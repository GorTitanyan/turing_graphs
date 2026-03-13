'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
	Box,
	Typography,
	CircularProgress,
	Divider,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Button,
	TextField,
	IconButton,
	Tooltip
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import GraphSidebar from './GraphSidebar';
import { onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebaseConfigs';
import { Graph, TuringVertex, TuringEdge } from '../home/HomeComponent';
import {
	ReactFlow,
	MiniMap,
	Controls,
	Background,
	useNodesState,
	useEdgesState,
	Node,
	Edge,
	NodeChange,
	applyNodeChanges,
	MarkerType,
	Handle,
	Position,
	EdgeLabelRenderer,
	useKeyPress
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useRouter } from 'next/navigation';
import DeleteIcon from '@mui/icons-material/Delete';

interface SingleGraphComponentProps {
	graphId: string;
	initialGraph?: Graph | null;
	serverError?: string | null;
}

const TuringNode = ({ data, selected }: any) => {
	const isCurrent = data.isCurrentTapeNode;
	return (
		<Box
			sx={{
				width: 60,
				height: 60,
				borderRadius: '50%',
				border: isCurrent ? '6px solid #22c55e' : '4px solid #000',
				bgcolor: isCurrent ? '#dcfce7' : '#fff',
				display: 'flex',
				justifyContent: 'center',
				alignItems: 'center',
				fontWeight: 900,
				fontSize: '1.1rem',
				color: isCurrent ? '#166534' : '#000',
				boxShadow: isCurrent
					? '0 0 0 4px rgba(34, 197, 94, 0.4), 0 4px 6px -1px rgb(0 0 0 / 0.1)'
					: selected
						? '0 0 0 2px #3b82f6, 0 4px 6px -1px rgb(0 0 0 / 0.1)'
						: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
				position: 'relative',
				transition: 'all 0.2s'
			}}
		>
			{data.label}
			{/* 8 Invisible handles to allow any-to-any connections */}
			<Handle type="target" position={Position.Top} id="top-t" style={{ opacity: 0 }} />
			<Handle type="source" position={Position.Top} id="top-s" style={{ opacity: 0 }} />

			<Handle type="target" position={Position.Bottom} id="bottom-t" style={{ opacity: 0 }} />
			<Handle type="source" position={Position.Bottom} id="bottom-s" style={{ opacity: 0 }} />

			<Handle type="target" position={Position.Left} id="left-t" style={{ opacity: 0 }} />
			<Handle type="source" position={Position.Left} id="left-s" style={{ opacity: 0 }} />

			<Handle type="target" position={Position.Right} id="right-t" style={{ opacity: 0 }} />
			<Handle type="source" position={Position.Right} id="right-s" style={{ opacity: 0 }} />
		</Box>
	);
};

const nodeTypes = {
	turing: TuringNode
};

const SelfLoopEdge = ({
	id,
	sourceX,
	sourceY,
	targetX,
	targetY,
	style = {},
	markerEnd,
	label
}: any) => {
	// A circular path on top of the node
	// We assume sourceX, sourceY is the top handle 'top-s'
	const radius = 25;
	const sX = sourceX - 8;
	const sY = sourceY;
	const tX = targetX + 8;
	const tY = targetY;

	// Control points for a balloon curve
	const cp1X = sX - 45;
	const cp1Y = sY - 65;
	const cp2X = tX + 45;
	const cp2Y = tY - 65;

	const path = `M ${sX} ${sY} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${tX} ${tY}`;

	const labelX = sourceX;
	const labelY = sourceY - 50;

	return (
		<>
			<path
				id={id}
				style={style}
				className="react-flow__edge-path"
				d={path}
				markerEnd={markerEnd}
				fill="none"
			/>
			{label && (
				<EdgeLabelRenderer>
					<div
						style={{
							position: 'absolute',
							transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
							background: '#fff',
							padding: '2px 6px',
							borderRadius: 4,
							fontSize: 12,
							fontWeight: 700,
							color: '#000',
							pointerEvents: 'all',
							whiteSpace: 'pre-line',
							textAlign: 'center',
							border: '1px solid #e2e8f0'
						}}
						className="nodrag nopan"
					>
						{label}
					</div>
				</EdgeLabelRenderer>
			)}
		</>
	);
};

const edgeTypes = {
	selfLoop: SelfLoopEdge
};

export default function SingleGraphComponent({
	graphId,
	initialGraph,
	serverError
}: SingleGraphComponentProps) {
	const { user, loading: authLoading, userData } = useAuth();
	const router = useRouter();

	const [activeGraph, setActiveGraph] = useState<Graph | null>(initialGraph || null);
	const [activeGraphLoading, setActiveGraphLoading] = useState(!initialGraph);

	// If the server passed an error, default to that error.
	const [error, setError] = useState(serverError || '');

	const isOwner = user && activeGraph && activeGraph.user_id === user.uid;
	const readOnly = !isOwner;

	// React Flow State
	const [nodes, setNodes] = useNodesState<Node>([]);
	const [edges, setEdges] = useEdgesState<Edge>([]);

	// Edge Creation Modal State
	const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

	// Deletion & Rename State
	const [deleteGraphOpen, setDeleteGraphOpen] = useState(false);
	const [renameGraphOpen, setRenameGraphOpen] = useState(false);
	const [editGraphName, setEditGraphName] = useState(initialGraph?.name || '');

	const deletePressed = useKeyPress('Delete');
	const backspacePressed = useKeyPress('Backspace');

	// Simulation State
	const [simState, setSimState] = useState<{
		status: 'uninitialized' | 'idle' | 'running' | 'halted' | 'error';
		tape: string[];
		headIndex: number;
		currentVertex: string | null;
		stepCount: number;
	}>({
		status: 'uninitialized',
		tape: [],
		headIndex: 0,
		currentVertex: null,
		stepCount: 0
	});

	// Highlight Active Node during simulation
	useEffect(() => {
		setNodes((nds) =>
			nds.map((n) => ({
				...n,
				data: { ...n.data, isCurrentTapeNode: n.id === simState.currentVertex }
			}))
		);
	}, [simState.currentVertex, setNodes]);

	// Simulation Handlers
	const handleInitSimulation = (xStr: string, yStr: string, zStr: string) => {
		if (!activeGraph || !activeGraph.vertices || activeGraph.vertices.length === 0) {
			setError('Please add at least one vertex to start the simulation.');
			return;
		}

		const startVertex = activeGraph.vertices.find((v) => v.id === 'q0') || activeGraph.vertices[0];

		const xVal = Number(xStr) || 0;
		const newTape = ['Λ', 'Λ'];
		for (let i = 0; i < xVal + 1; i++) newTape.push('1');

		// Only add the Y block (and the separator) if the user actually typed something in the Y input
		if (yStr.trim() !== '') {
			const yVal = Number(yStr) || 0;
			newTape.push('*');
			for (let i = 0; i < yVal + 1; i++) newTape.push('1');
		}

		// Only add the Z block (and the separator) if the user actually typed something in the Z input
		if (zStr.trim() !== '') {
			const zVal = Number(zStr) || 0;
			newTape.push('*');
			for (let i = 0; i < zVal + 1; i++) newTape.push('1');
		}

		newTape.push('Λ');
		newTape.push('Λ');

		setSimState({
			status: 'idle',
			tape: newTape,
			headIndex: 2, // Points to the first '1' (or first 'Λ' if x=0)
			currentVertex: startVertex.id,
			stepCount: 0
		});
	};

	const getNextSimState = (prev: typeof simState, graph: Graph | null): typeof simState => {
		if (prev.status === 'halted' || prev.status === 'error') return prev;
		if (prev.stepCount > 10000) return { ...prev, status: 'error' };

		let { tape, headIndex, currentVertex, stepCount } = prev;
		const currentSymbol = tape[headIndex] || 'Λ';

		// Find transition
		const edge = graph?.edges?.find(
			(e) => e.source === currentVertex && e.readSymbol === currentSymbol
		);

		if (!edge) {
			return { ...prev, status: 'halted' };
		}

		const newTape = [...tape];
		newTape[headIndex] = edge.writeSymbol;

		let newHeadIndex = headIndex;
		if (edge.direction === 'R') newHeadIndex++;
		else if (edge.direction === 'L') newHeadIndex--;

		// Dynamically grow tape to the left
		if (newHeadIndex < 0) {
			newTape.unshift('Λ');
			newHeadIndex = 0;
		}
		// Dynamically grow tape to the right
		else if (newHeadIndex >= newTape.length) {
			newTape.push('Λ');
		}

		return {
			status: prev.status === 'running' ? 'running' : 'idle', // Keep running if was playing, else pause
			tape: newTape,
			headIndex: newHeadIndex,
			currentVertex: edge.target,
			stepCount: stepCount + 1
		};
	};

	const executeSimulationStep = () => {
		setSimState((prev) => getNextSimState(prev, activeGraph));
	};

	const handlePlaySimulation = () => setSimState((s) => ({ ...s, status: 'running' }));
	const handlePauseSimulation = () => setSimState((s) => ({ ...s, status: 'idle' }));
	const handleStepSimulation = () => executeSimulationStep();

	const handleFinishSimulation = () => {
		setSimState((prev) => {
			let currentState = prev;
			if (currentState.status === 'uninitialized') return currentState;

			// Limit to prevent browser hang
			let innerSteps = 0;
			while (
				currentState.status !== 'halted' &&
				currentState.status !== 'error' &&
				innerSteps < 10000
			) {
				currentState = getNextSimState(currentState, activeGraph);
				innerSteps++;
			}

			if (innerSteps >= 10000 && currentState.status !== 'halted') {
				currentState.status = 'error';
			}

			return { ...currentState, status: currentState.status === 'error' ? 'error' : 'halted' };
		});
	};

	const handleResetSimulation = () =>
		setSimState({
			status: 'uninitialized',
			tape: [],
			headIndex: 0,
			currentVertex: null,
			stepCount: 0
		});

	// Test Case Handlers
	const handleAddTestCase = async (x: string, y: string, z: string) => {
		if (!activeGraph) return;
		const newTestCase = { id: crypto.randomUUID(), x, y, z };
		const updatedTestCases = [...(activeGraph.testCases || []), newTestCase];

		try {
			const graphRef = doc(db, 'graphs', graphId);
			await updateDoc(graphRef, { testCases: updatedTestCases });
		} catch (err) {
			console.error('Failed to add test case:', err);
			alert('Failed to save test case.');
		}
	};

	const handleDeleteTestCase = async (tcId: string) => {
		if (!activeGraph) return;
		const updatedTestCases = (activeGraph.testCases || []).filter((tc) => tc.id !== tcId);

		try {
			const graphRef = doc(db, 'graphs', graphId);
			await updateDoc(graphRef, { testCases: updatedTestCases });
		} catch (err) {
			console.error('Failed to delete test case:', err);
			alert('Failed to delete test case.');
		}
	};

	// The play interval
	useEffect(() => {
		let timer: NodeJS.Timeout;
		if (simState.status === 'running') {
			timer = setInterval(() => {
				executeSimulationStep();
			}, 300); // 300ms per step
		}
		return () => clearInterval(timer);
	}, [simState.status, activeGraph]);

	// Sync React Flow nodes & edges with Firestore data whenever activeGraph updates
	useEffect(() => {
		if (activeGraph) {
			if (activeGraph.vertices) {
				const tfNodes: Node[] = activeGraph.vertices.map((v: TuringVertex) => ({
					id: v.id,
					position: v.position,
					data: { label: v.id },
					type: 'turing'
				}));
				setNodes(tfNodes);
			}

			if (activeGraph.edges) {
				// Group edges to prevent overlapping visuals for multi-edges
				const groupedEdges = new Map<
					string,
					{
						id: string;
						source: string;
						target: string;
						labels: string[];
					}
				>();

				activeGraph.edges.forEach((e: TuringEdge) => {
					const key = `${e.source}-${e.target}`;
					if (!groupedEdges.has(key)) {
						groupedEdges.set(key, {
							id: `edge-${e.source}-${e.target}`,
							source: e.source,
							target: e.target,
							labels: []
						});
					}
					groupedEdges.get(key)!.labels.push(`(${e.readSymbol}, ${e.writeSymbol}, ${e.direction})`);
				});

				const tfEdges: Edge[] = Array.from(groupedEdges.values()).map((grp) => {
					const isSelfLoop = grp.source === grp.target;
					const isBidirectional = groupedEdges.has(`${grp.target}-${grp.source}`);

					let sourceHandle = 'right-s';
					let targetHandle = 'left-t';

					const sourceNode = activeGraph.vertices.find((v: TuringVertex) => v.id === grp.source);
					const targetNode = activeGraph.vertices.find((v: TuringVertex) => v.id === grp.target);

					if (isSelfLoop) {
						// Custom SelfLoop Edge uses top handles
						sourceHandle = 'top-s';
						targetHandle = 'top-t';
					} else if (isBidirectional) {
						// Bidirectional: Use Top/Top and Bottom/Bottom to separate arcs
						if (grp.source < grp.target) {
							sourceHandle = 'top-s';
							targetHandle = 'top-t';
						} else {
							sourceHandle = 'bottom-s';
							targetHandle = 'bottom-t';
						}
					} else if (sourceNode && targetNode) {
						// Dynamic Routing for unidirectional edges
						const dx = targetNode.position.x - sourceNode.position.x;
						const dy = targetNode.position.y - sourceNode.position.y;
						if (Math.abs(dx) > Math.abs(dy)) {
							sourceHandle = dx > 0 ? 'right-s' : 'left-s';
							targetHandle = dx > 0 ? 'left-t' : 'right-t';
						} else {
							sourceHandle = dy > 0 ? 'bottom-s' : 'top-s';
							targetHandle = dy > 0 ? 'top-t' : 'bottom-t';
						}
					}

					return {
						id: grp.id,
						source: grp.source,
						target: grp.target,
						sourceHandle,
						targetHandle,
						label: grp.labels.join('\n'),
						type: isSelfLoop ? 'selfLoop' : 'bezier',
						animated: false,
						markerEnd: {
							type: MarkerType.ArrowClosed,
							width: 14,
							height: 14,
							color: '#000'
						},
						style: {
							strokeWidth: 3,
							stroke: '#000'
						},
						labelStyle: {
							fontWeight: 700,
							fill: '#000'
						}
					};
				});
				setEdges(tfEdges);
			}
		}
	}, [activeGraph, setNodes, setEdges]);

	useEffect(() => {
		if (authLoading) return;
		if (!user) {
			setActiveGraphLoading(false);
			return;
		}

		// Security Check on Server Data (if it was successfully fetched)
		if (initialGraph) {
			const isAdmin = userData?.role === 'admin';
			const isOwner = initialGraph.user_id === user.uid;
			const isPublic =
				initialGraph.visibility === 'public' ||
				(initialGraph.visibility === undefined && initialGraph.is_public);
			const isFriendsOnly = initialGraph.visibility === 'friends';
			const isFriend = userData?.role === 'friend';

			if (!isOwner && !isAdmin && !isPublic && !(isFriendsOnly && (isFriend || isAdmin))) {
				setError('You do not have permission to view this restricted graph.');
				setActiveGraphLoading(false);
				return;
			}
		}

		// Set up real-time listener for the Active Graph (so we see Alphabet updates immediately)
		const docRef = doc(db, 'graphs', graphId);
		const unsubscribe = onSnapshot(
			docRef,
			(docSnap) => {
				if (docSnap.exists()) {
					const data = docSnap.data() as Graph;
					const isAdmin = userData?.role === 'admin';
					const isOwner = data.user_id === user.uid;
					const isPublic =
						data.visibility === 'public' || (data.visibility === undefined && data.is_public);
					const isFriendsOnly = data.visibility === 'friends';
					const isFriend = userData?.role === 'friend';

					if (isOwner || isAdmin || isPublic || (isFriendsOnly && (isFriend || isAdmin))) {
						setActiveGraph(data);
						setEditGraphName(data.name); // Sync rename state too
						setError('');
					} else {
						setError('You do not have permission to view this restricted graph.');
					}
				} else {
					setError('Graph not found.');
				}
				setActiveGraphLoading(false);
			},
			(err) => {
				console.error('Graph snapshot error:', err);
				setError(
					'Error loading graph: ' +
						(err.code === 'permission-denied' ? 'Permission denied' : err.message)
				);
				setActiveGraphLoading(false);
			}
		);

		return () => unsubscribe();
	}, [user, authLoading, userData, graphId, initialGraph]);

	/**
	 * Handle Node Dragging and Updating Firestore
	 */
	const onNodesChange = async (changes: NodeChange[]) => {
		if (readOnly) return;
		// Immediately update the local React Flow state so dragging is smooth
		setNodes((nds) => applyNodeChanges(changes, nds));

		// Find any nodes that just finished moving (drag stopped)
		const positionChanges = changes.filter(
			(c) => c.type === 'position' && !c.dragging && c.position
		);

		if (positionChanges.length > 0 && activeGraph) {
			// Deep copy the current vertices so we can mutate the positions
			const updatedVertices = [...(activeGraph.vertices || [])];

			let hasUpdates = false;

			positionChanges.forEach((change) => {
				if (change.type === 'position' && change.position) {
					const vertexIndex = updatedVertices.findIndex((v) => v.id === change.id);
					if (vertexIndex !== -1) {
						// Only snap an update to firebase if position meaningfully changed
						const oldPos = updatedVertices[vertexIndex].position;
						const newPos = change.position;
						if (oldPos.x !== newPos.x || oldPos.y !== newPos.y) {
							updatedVertices[vertexIndex] = {
								...updatedVertices[vertexIndex],
								position: { ...newPos }
							};
							hasUpdates = true;
						}
					}
				}
			});

			// If changes occurred, save quietly to Firestore in the background
			if (hasUpdates) {
				try {
					const graphRef = doc(db, 'graphs', graphId);
					await updateDoc(graphRef, { vertices: updatedVertices });
				} catch (err) {
					console.error('Failed to save node position:', err);
				}
			}
		}
	};

	/**
	 * Handle Batch Deleting Selected Nodes via Keyboard
	 */
	const onNodesDelete = async (deletedNodes: Node[]) => {
		if (readOnly) return;
		if (!activeGraph) return;

		const deletedNodeIds = new Set(deletedNodes.map((n) => n.id));

		// Filter out the deleted vertices
		const newVertices = (activeGraph.vertices || []).filter((v) => !deletedNodeIds.has(v.id));

		// Filter out any edges that were attached to the deleted vertices
		const newEdges = (activeGraph.edges || []).filter(
			(e) => !deletedNodeIds.has(e.source) && !deletedNodeIds.has(e.target)
		);

		try {
			const graphRef = doc(db, 'graphs', graphId);
			await updateDoc(graphRef, {
				vertices: newVertices,
				edges: newEdges
			});
		} catch (err) {
			console.error('Error deleting nodes from Firestore:', err);
			alert('Failed to delete nodes from database.');
		}
	};

	/**
	 * Handle Whole Graph Deletion
	 */
	const confirmDeleteGraph = async () => {
		setDeleteGraphOpen(false);
		setActiveGraphLoading(true);
		try {
			const { deleteDoc, doc: fsDoc } = await import('firebase/firestore');
			await deleteDoc(fsDoc(db, 'graphs', graphId));
			router.push('/');
		} catch (error) {
			console.error('Error deleting graph:', error);
			alert('Failed to delete graph.');
			setActiveGraphLoading(false);
		}
	};

	/**
	 * Handle Renaming Graph
	 */
	const handleRenameGraph = async () => {
		if (!editGraphName.trim() || editGraphName === activeGraph?.name) {
			setRenameGraphOpen(false);
			setEditGraphName(activeGraph?.name || '');
			return;
		}

		setRenameGraphOpen(false);
		try {
			const graphRef = doc(db, 'graphs', graphId);
			await updateDoc(graphRef, { name: editGraphName.trim() });
		} catch (error) {
			console.error('Error renaming graph:', error);
			alert('Failed to rename graph.');
		}
	};

	/**
	 * Handle Clicking a Node to open edge creation in sidebar
	 */
	const onNodeClick = (event: React.MouseEvent, node: Node) => {
		// Even in read-only, clicking a node can view its transitions
		setSelectedNodeId(node.id);
	};

	if (authLoading) {
		return (
			<Box
				sx={{
					display: 'flex',
					justifyContent: 'center',
					alignItems: 'center',
					minHeight: '100vh',
					bgcolor: '#f8fafc'
				}}
			>
				<CircularProgress />
			</Box>
		);
	}

	const showSidebar = !!activeGraph;

	return (
		<Box
			sx={{
				display: 'flex',
				flexDirection: { xs: 'column-reverse', sm: 'row' },
				height: 'calc(100dvh - 65px)', // Fixed height for React Flow
				overflow: 'hidden', // Prevent page scroll, keep scroll inside flex children
				bgcolor: '#f8fafc',
				// Global style overrides to hide Handles and polish UI
				'& .react-flow__handle': {
					width: '1px !important',
					height: '1px !important',
					minWidth: '0 !important',
					minHeight: '0 !important',
					opacity: 0,
					pointerEvents: 'none !important'
				},
				'& .react-flow__edge-path': {
					strokeWidth: '3px !important',
					stroke: '#000 !important'
				},
				'& .react-flow__edge-text': {
					fontWeight: 800,
					fontSize: '14px'
				}
			}}
		>
			{/* Swap global Sidebar for GraphSidebar */}
			{activeGraph && !error ? (
				<GraphSidebar
					graph={activeGraph}
					selectedNodeId={selectedNodeId}
					setSelectedNodeId={setSelectedNodeId}
					simulationStatus={simState.status}
					onInitSimulation={handleInitSimulation}
					onPlaySimulation={handlePlaySimulation}
					onPauseSimulation={handlePauseSimulation}
					onStepSimulation={handleStepSimulation}
					onFinishSimulation={handleFinishSimulation}
					onResetSimulation={handleResetSimulation}
					onAddTestCase={handleAddTestCase}
					onDeleteTestCase={handleDeleteTestCase}
					onRenameGraph={() => setRenameGraphOpen(true)}
					onDeleteGraph={() => setDeleteGraphOpen(true)}
					readOnly={readOnly}
				/>
			) : (
				<Box
					sx={{
						width: { xs: '100%', sm: 280 },
						flexShrink: 0,
						borderRight: { sm: '1px solid' },
						borderColor: 'divider',
						p: 2
					}}
				>
					{!error && <CircularProgress size={24} />}
				</Box>
			)}

			<Box component="main" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
				{activeGraphLoading ? (
					<Box
						sx={{ display: 'flex', flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}
					>
						<CircularProgress />
					</Box>
				) : error ? (
					<Box
						sx={{
							display: 'flex',
							flexGrow: 1,
							justifyContent: 'center',
							alignItems: 'center',
							flexDirection: 'column',
							gap: 2,
							height: '100%'
						}}
					>
						<Typography variant="h6" color="error.main" fontWeight={600}>
							{error}
						</Typography>
					</Box>
				) : activeGraph ? (
					<Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', height: '100%' }}>
						{/* Workspace Board */}
						<Box sx={{ flexGrow: 1, position: 'relative' }}>
							{/* Tape Viewer UI */}
							{simState.tape.length > 0 && (
								<Box
									sx={{
										position: 'absolute',
										top: 20,
										left: '50%',
										transform: 'translateX(-50%)',
										zIndex: 10,
										display: 'flex',
										bgcolor: '#fff',
										border: '3px solid #000',
										borderRadius: 2,
										boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
										maxWidth: '95%',
										overflowX: 'auto',
										alignItems: 'center'
									}}
								>
									{simState.tape.map((symbol, idx) => (
										<Box
											key={idx}
											sx={{
												minWidth: { xs: 35, sm: 45 },
												height: { xs: 35, sm: 45 },
												display: 'flex',
												justifyContent: 'center',
												alignItems: 'center',
												borderRight: idx < simState.tape.length - 1 ? '2px solid #e2e8f0' : 'none',
												bgcolor: idx === simState.headIndex ? 'primary.100' : 'transparent',
												fontWeight: 900,
												fontSize: { xs: '1rem', sm: '1.2rem' },
												color: idx === simState.headIndex ? 'primary.main' : '#000',
												transition: 'background-color 0.2s'
											}}
										>
											{symbol === 'Λ' ? 'Λ' : symbol}
										</Box>
									))}
								</Box>
							)}

							<ReactFlow
								nodes={nodes}
								edges={edges}
								onNodesChange={onNodesChange}
								onNodesDelete={onNodesDelete}
								onNodeClick={onNodeClick}
								onPaneClick={() => setSelectedNodeId(null)}
								nodeTypes={nodeTypes}
								edgeTypes={edgeTypes}
								deleteKeyCode={readOnly ? [] : ['Backspace', 'Delete']}
								fitView
								panOnScroll={true}
								selectionOnDrag={!readOnly}
								panOnDrag={readOnly ? true : [1, 2]}
								nodesDraggable={!readOnly}
								nodesConnectable={!readOnly}
								elementsSelectable={!readOnly}
								attributionPosition="bottom-right"
							>
								<Background color="#ccc" gap={16} />
								<Controls />
								<MiniMap nodeStrokeWidth={3} zoomable pannable />
							</ReactFlow>
						</Box>
					</Box>
				) : null}
			</Box>

			{/* Custom MUI Dialog for Deleting the Entire Graph */}
			<Dialog
				open={deleteGraphOpen}
				onClose={() => setDeleteGraphOpen(false)}
				PaperProps={{ sx: { borderRadius: 3, p: 1 } }}
			>
				<DialogTitle sx={{ fontWeight: 800 }}>Delete Entire Graph Workspace</DialogTitle>
				<DialogContent>
					<Typography>
						Are you sure you want to permanently delete <b>"{activeGraph?.name}"</b>? All vertices
						and edges will be lost.
					</Typography>
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button
						onClick={() => setDeleteGraphOpen(false)}
						color="inherit"
						sx={{ fontWeight: 600 }}
					>
						Cancel
					</Button>
					<Button
						onClick={confirmDeleteGraph}
						color="error"
						variant="contained"
						sx={{ fontWeight: 700, borderRadius: 2 }}
					>
						Delete Forever
					</Button>
				</DialogActions>
			</Dialog>

			{/* Custom MUI Dialog for Renaming the Graph */}
			<Dialog
				open={renameGraphOpen}
				onClose={() => {
					setRenameGraphOpen(false);
					setEditGraphName(activeGraph?.name || '');
				}}
				PaperProps={{ sx: { borderRadius: 3, p: 1, minWidth: { xs: 300, sm: 400 } } }}
			>
				<DialogTitle sx={{ fontWeight: 800 }}>Rename Graph</DialogTitle>
				<DialogContent>
					<Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
						Provide a new name for your Turing Machine graph.
					</Typography>
					<TextField
						autoFocus
						margin="dense"
						id="name"
						label="Graph Name"
						type="text"
						fullWidth
						variant="outlined"
						value={editGraphName}
						onChange={(e) => setEditGraphName(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === 'Enter') {
								e.preventDefault();
								handleRenameGraph();
							}
						}}
					/>
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button
						onClick={() => {
							setRenameGraphOpen(false);
							setEditGraphName(activeGraph?.name || '');
						}}
						color="inherit"
						sx={{ fontWeight: 600 }}
					>
						Cancel
					</Button>
					<Button
						onClick={handleRenameGraph}
						color="primary"
						variant="contained"
						sx={{ fontWeight: 700, borderRadius: 2 }}
						disabled={!editGraphName.trim() || editGraphName === activeGraph?.name}
					>
						Save Changes
					</Button>
				</DialogActions>
			</Dialog>
		</Box>
	);
}
