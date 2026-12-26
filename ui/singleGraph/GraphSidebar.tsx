'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
	Box,
	Button,
	Typography,
	List,
	ListItem,
	ListItemIcon,
	ListItemText,
	TextField,
	InputAdornment,
	IconButton,
	FormControl,
	InputLabel,
	Select,
	MenuItem,
	Divider,
	CircularProgress,
	Alert,
	Autocomplete,
	Tooltip
} from '@mui/material';
import { createFilterOptions } from '@mui/material/Autocomplete';
import AbcIcon from '@mui/icons-material/Abc';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import AddIcon from '@mui/icons-material/Add';
import CircleIcon from '@mui/icons-material/Circle';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import RefreshIcon from '@mui/icons-material/Refresh';
import PublicIcon from '@mui/icons-material/Public';
import LockIcon from '@mui/icons-material/Lock';
import GroupIcon from '@mui/icons-material/Group';
import StarRateIcon from '@mui/icons-material/StarRate';
import RateReviewIcon from '@mui/icons-material/RateReview';
import { Graph, TuringEdge } from '../home/HomeComponent';
import {
	doc,
	updateDoc,
	collection,
	addDoc,
	query,
	where,
	orderBy,
	onSnapshot,
	serverTimestamp
} from 'firebase/firestore';
import { db } from '../../firebaseConfigs';
import { useAuth } from '@/context/AuthContext';

interface Review {
	id: string;
	graph_id: string;
	user_id: string;
	user_email: string;
	rating: number; // 1-4
	comment: string;
	createdAt: any;
}

interface GraphSidebarProps {
	graph: Graph;
	selectedNodeId?: string | null;
	setSelectedNodeId?: React.Dispatch<React.SetStateAction<string | null>>;
	simulationStatus?: 'uninitialized' | 'idle' | 'running' | 'halted' | 'error';
	onInitSimulation?: (x: string, y: string, z: string) => void;
	onPlaySimulation?: () => void;
	onPauseSimulation?: () => void;
	onStepSimulation?: () => void;
	onFinishSimulation?: () => void;
	onResetSimulation?: () => void;
	onRenameGraph?: () => void;
	onDeleteGraph?: () => void;
	onAddTestCase?: (x: string, y: string, z: string) => void;
	onDeleteTestCase?: (tcId: string) => void;
	readOnly?: boolean;
}

export default function GraphSidebar({
	graph,
	selectedNodeId,
	setSelectedNodeId,
	simulationStatus = 'uninitialized',
	onInitSimulation,
	onPlaySimulation,
	onPauseSimulation,
	onStepSimulation,
	onFinishSimulation,
	onResetSimulation,
	onRenameGraph,
	onDeleteGraph,
	onAddTestCase,
	onDeleteTestCase,
	readOnly = false
}: GraphSidebarProps) {
	const [currentView, setCurrentView] = useState<
		'menu' | 'alphabet' | 'vertices' | 'simulation' | 'assistant' | 'reviews' | 'importGraph'
	>(readOnly ? 'simulation' : 'menu');
	const { user, userData } = useAuth();
	const [userGraphs, setUserGraphs] = useState<Graph[]>([]);
	const [userGraphsLoading, setUserGraphsLoading] = useState(false);
	const [reviews, setReviews] = useState<Review[]>([]);
	const [newRating, setNewRating] = useState<number>(0);
	const [newComment, setNewComment] = useState('');
	const [reviewLoading, setReviewLoading] = useState(false);
	const filter = createFilterOptions<string>();
	const [newAlphabet, setNewAlphabet] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');

	// AI Assistant State
	const [aiPrompt, setAiPrompt] = useState('');
	const [aiLoading, setAiLoading] = useState(false);
	const [aiError, setAiError] = useState('');

	// Edge Creation Form State
	const [edgeReadSymbol, setEdgeReadSymbol] = useState('Λ');
	const [edgeWriteSymbol, setEdgeWriteSymbol] = useState('Λ');
	const [edgeDirection, setEdgeDirection] = useState<'L' | 'R' | 'S'>('R');
	const [edgeTargetNode, setEdgeTargetNode] = useState<string>('');
	const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);

	// Form State for editing an existing vertex name inline
	const [editingVertexId, setEditingVertexId] = useState<string | null>(null);
	const [editingVertexName, setEditingVertexName] = useState('');

	// Simulation State (Input Values)
	const [simX, setSimX] = useState<string>('5');
	const [simY, setSimY] = useState<string>('0');
	const [simZ, setSimZ] = useState<string>('');

	useEffect(() => {
		if (currentView === 'importGraph' && user && graph?._id) {
			setUserGraphsLoading(true);
			const q = query(collection(db, 'graphs'), where('user_id', '==', user.uid));
			const unsubscribe = onSnapshot(
				q,
				(snapshot) => {
					const fetchedGraphs: Graph[] = [];
					snapshot.forEach((doc) => {
						const data = doc.data() as Graph;
						if (data._id !== graph._id) {
							fetchedGraphs.push(data);
						}
					});
					setUserGraphs(fetchedGraphs);
					setUserGraphsLoading(false);
				},
				(err) => {
					console.error('Failed to fetch graphs for import:', err);
					setUserGraphsLoading(false);
				}
			);
			return () => unsubscribe();
		}
	}, [currentView, user, graph?._id]);

	// Fallback to defaults just in case old graphs don't have the array yet
	const defaultAlphabets = ['Λ', '1', '*'];
	const displayAlphabets = graph.alphabet
		? Array.from(new Set(graph.alphabet.map((a) => (a === 'blank' ? 'Λ' : a))))
		: defaultAlphabets;
	const displayVertices = graph.vertices || [];

	const handleAddAlphabet = async (e: React.FormEvent) => {
		e.preventDefault();
		const trimmedVal = newAlphabet.trim();

		if (!trimmedVal) {
			setError('Alphabet cannot be empty');
			return;
		}

		if (displayAlphabets.includes(trimmedVal)) {
			setError('Alphabet already exists');
			return;
		}

		setError('');
		setLoading(true);

		try {
			const updatedAlphabets = [...displayAlphabets, trimmedVal];
			const graphRef = doc(db, 'graphs', graph._id);

			// Update the alphabet array in Firestore
			await updateDoc(graphRef, {
				alphabet: updatedAlphabets
			});

			setNewAlphabet(''); // Clear input on success
		} catch (err: any) {
			console.error('Failed to add alphabet:', err);
			setError(err.message || 'Failed to update graph');
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		if (!graph._id) return;

		const q = query(
			collection(db, 'graph_reviews'),
			where('graph_id', '==', graph._id),
			orderBy('createdAt', 'desc')
		);

		const unsubscribe = onSnapshot(
			q,
			(snapshot) => {
				const fetchedReviews: Review[] = [];
				snapshot.forEach((doc) => {
					fetchedReviews.push({ id: doc.id, ...doc.data() } as Review);
				});
				setReviews(fetchedReviews);
			},
			(err) => {
				console.error('Failed to fetch reviews:', err);
			}
		);

		return () => unsubscribe();
	}, [graph._id]);

	const handleSaveReview = async () => {
		if (!user || newRating === 0) return;
		setReviewLoading(true);
		setError('');
		try {
			// Check if user already reviewed
			const alreadyReviewed = reviews.some((r) => r.user_id === user.uid);
			if (alreadyReviewed) {
				setError('You have already reviewed this graph.');
				setReviewLoading(false);
				return;
			}

			await addDoc(collection(db, 'graph_reviews'), {
				graph_id: graph._id,
				user_id: user.uid,
				user_email: user.email,
				rating: newRating,
				comment: newComment.trim(),
				createdAt: serverTimestamp()
			});
			setNewRating(0);
			setNewComment('');
		} catch (err: any) {
			console.error('Failed to save review:', err);
			setError(err.message || 'Failed to save your review');
		} finally {
			setReviewLoading(false);
		}
	};

	const handleVisibilityChange = async (newVisibility: 'private' | 'friends' | 'public') => {
		if (readOnly) return;
		setLoading(true);
		setError('');
		try {
			const graphRef = doc(db, 'graphs', graph._id);
			await updateDoc(graphRef, {
				visibility: newVisibility,
				is_public: newVisibility === 'public' // keep legacy sync
			});
		} catch (err: any) {
			console.error('Failed to update visibility:', err);
			setError(err.message || 'Failed to update visibility');
		} finally {
			setLoading(false);
		}
	};

	const handleImportGraph = async (importedGraph: Graph) => {
		if (!importedGraph || !graph) return;
		setLoading(true);
		setError('');

		try {
			const currentVertices = [...(graph.vertices || [])];
			const currentEdges = [...(graph.edges || [])];

			// 1. Calculate Next Suffix index and bound positions
			let maxN = 0;
			let maxX = 0;
			currentVertices.forEach((v: any) => {
				const match = v.id.match(/_(\d+)$/);
				if (match) {
					const num = parseInt(match[1], 10);
					if (num > maxN) maxN = num;
				}
				if (v.position && v.position.x > maxX) {
					maxX = v.position.x;
				}
			});
			const nextN = maxN + 1;

			// Calculate minimum x of imported graph for normalization
			let minX = importedGraph.vertices.length > 0 ? importedGraph.vertices[0].position.x : 0;
			importedGraph.vertices.forEach((v) => {
				if (v.position && v.position.x < minX) {
					minX = v.position.x;
				}
			});

			const offsetX = maxX > 0 ? maxX + 300 : 300; // spacing allowance

			// 2. Remap Vertices
			const newVertices = importedGraph.vertices.map((v) => ({
				id: `${v.id}_${nextN}`,
				position: {
					x: (v.position ? v.position.x : 0) - minX + offsetX,
					y: v.position ? v.position.y : 0
				},
				importedGroupSuffix: nextN,
				importedFrom: importedGraph._id,
				importedFromName: importedGraph.name
			}));

			// 3. Remap Edges
			const newEdges = importedGraph.edges.map((e) => ({
				id: crypto.randomUUID(),
				source: `${e.source}_${nextN}`,
				target: `${e.target}_${nextN}`,
				readSymbol: e.readSymbol,
				writeSymbol: e.writeSymbol,
				direction: e.direction,
				importedGroupSuffix: nextN,
				importedFrom: importedGraph._id
			}));

			// 4. Merge Alphabets
			const mergedAlphabets = Array.from(new Set([
				...(graph.alphabet || []),
				...(importedGraph.alphabet || [])
			]));

			const updateData: any = {
				vertices: [...currentVertices, ...newVertices],
				edges: [...currentEdges, ...newEdges],
				alphabet: mergedAlphabets
			};

			const graphRef = doc(db, 'graphs', graph._id);
			await updateDoc(graphRef, updateData);

			setError(`Successfully imported "${importedGraph.name}" with suffix _${nextN}`);
			setCurrentView('menu');
		} catch (err: any) {
			console.error('Failed to import graph:', err);
			setError(err.message || 'Failed to import graph.');
		} finally {
			setLoading(false);
		}
	};

	const handleDeleteImportsBySuffix = async (suffix: number) => {
		if (!graph) return;
		setLoading(true);
		setError('');

		try {
			const updatedVertices = (graph.vertices || []).filter(
				(v: any) => v.importedGroupSuffix !== suffix
			);
			const updatedEdges = (graph.edges || []).filter(
				(e: any) => e.importedGroupSuffix !== suffix
			);

			const graphRef = doc(db, 'graphs', graph._id);
			await updateDoc(graphRef, {
				vertices: updatedVertices,
				edges: updatedEdges
			});
		} catch (err: any) {
			console.error('Failed to delete import group:', err);
			setError('Failed to remove imported nodes.');
		} finally {
			setLoading(false);
		}
	};

	const handleDeleteAlphabet = async (alphabetToRemove: string) => {
		// Prevent deleting protected defaults
		if (defaultAlphabets.includes(alphabetToRemove)) return;

		setLoading(true);
		setError('');

		try {
			const updatedAlphabets = displayAlphabets.filter((a) => a !== alphabetToRemove);
			const graphRef = doc(db, 'graphs', graph._id);

			await updateDoc(graphRef, {
				alphabet: updatedAlphabets
			});
		} catch (err: any) {
			console.error('Failed to delete alphabet:', err);
			setError(err.message || 'Failed to update graph');
		} finally {
			setLoading(false);
		}
	};

	const handleAddVertex = async () => {
		setLoading(true);
		setError('');

		try {
			// Find the next available index for 'qN'
			let nextIndex = 0;
			const existingIds = displayVertices.map((v) => v.id);
			while (existingIds.includes(`q${nextIndex}`)) {
				nextIndex++;
			}

			const newVertexId = `q${nextIndex}`;

			// Give it a default starting position on the canvas (cascading slightly)
			const newPosition = {
				x: 100 + nextIndex * 20,
				y: 100 + nextIndex * 20
			};

			const updatedVertices = [...displayVertices, { id: newVertexId, position: newPosition }];
			const graphRef = doc(db, 'graphs', graph._id);

			await updateDoc(graphRef, {
				vertices: updatedVertices
			});
		} catch (err: any) {
			console.error('Failed to add vertex:', err);
			setError(err.message || 'Failed to update graph');
		} finally {
			setLoading(false);
		}
	};

	const handleDeleteVertex = async (vertexId: string) => {
		setLoading(true);
		setError('');

		try {
			// Remove the vertex
			const updatedVertices = displayVertices.filter((v) => v.id !== vertexId);
			// Also remove any edges connected to this vertex
			const displayEdges = graph.edges || [];
			const updatedEdges = displayEdges.filter(
				(e) => e.source !== vertexId && e.target !== vertexId
			);

			const graphRef = doc(db, 'graphs', graph._id);

			await updateDoc(graphRef, {
				vertices: updatedVertices,
				edges: updatedEdges
			});
		} catch (err: any) {
			console.error('Failed to delete vertex:', err);
			setError(err.message || 'Failed to update graph');
		} finally {
			setLoading(false);
		}
	};

	const handleSaveVertexName = async (oldId: string) => {
		const newName = editingVertexName.trim();
		if (!newName) {
			setError('Vertex name cannot be empty.');
			return;
		}
		if (newName === oldId) {
			// No change
			setEditingVertexId(null);
			return;
		}
		if (displayVertices.some((v) => v.id === newName)) {
			setError('A vertex with this name already exists.');
			return;
		}

		try {
			setLoading(true);
			setError('');

			// 1. Update Vertices Array
			const updatedVertices = displayVertices.map((v) => {
				if (v.id === oldId) {
					return { ...v, id: newName };
				}
				return v;
			});

			// 2. Cascade Update to Edges Array
			const updatedEdges = (graph.edges || []).map((e) => {
				const modifiedEdge = { ...e };
				if (modifiedEdge.source === oldId) modifiedEdge.source = newName;
				if (modifiedEdge.target === oldId) modifiedEdge.target = newName;
				return modifiedEdge;
			});

			const docRef = doc(db, 'graphs', graph._id);
			await updateDoc(docRef, { vertices: updatedVertices, edges: updatedEdges });

			// Reset edit state
			setEditingVertexId(null);
			setEditingVertexName('');

			// If this node was selected for edge editing, update the selection
			if (selectedNodeId === oldId && setSelectedNodeId) {
				setSelectedNodeId(newName);
			}
		} catch (err: any) {
			console.error('Rename vertex err', err);
			setError(err.message || 'Failed to rename vertex.');
		} finally {
			setLoading(false);
		}
	};

	const handleDeleteEdge = async (edgeId: string) => {
		setLoading(true);
		setError('');

		try {
			const updatedEdges = (graph.edges || []).filter((e) => e.id !== edgeId);
			const graphRef = doc(db, 'graphs', graph._id);
			await updateDoc(graphRef, { edges: updatedEdges });

			if (editingEdgeId === edgeId) {
				resetForm();
			}
		} catch (err: any) {
			console.error('Failed to delete edge:', err);
			setError('Failed to delete transition.');
		} finally {
			setLoading(false);
		}
	};

	const handleEditEdge = (edge: TuringEdge) => {
		setEditingEdgeId(edge.id);
		setEdgeReadSymbol(edge.readSymbol);
		setEdgeWriteSymbol(edge.writeSymbol);
		setEdgeDirection(edge.direction);
		setEdgeTargetNode(edge.target);
	};

	const resetForm = () => {
		setEditingEdgeId(null);
		setEdgeReadSymbol('Λ');
		setEdgeWriteSymbol('Λ');
		setEdgeDirection('R');
		setEdgeTargetNode('');
	};

	const handleSaveEdge = async () => {
		if (!graph || !selectedNodeId || !edgeTargetNode) {
			setError('Please select a target node.');
			return;
		}

		setLoading(true);
		setError('');

		try {
			const currentEdges = [...(graph.edges || [])];

			if (editingEdgeId) {
				// Update existing
				const edgeIndex = currentEdges.findIndex((e) => e.id === editingEdgeId);
				if (edgeIndex !== -1) {
					currentEdges[edgeIndex] = {
						...currentEdges[edgeIndex],
						readSymbol: edgeReadSymbol,
						writeSymbol: edgeWriteSymbol,
						direction: edgeDirection,
						target: edgeTargetNode
					};
				}
			} else {
				// Add new
				const newEdge: TuringEdge = {
					id: crypto.randomUUID(),
					source: selectedNodeId,
					target: edgeTargetNode,
					readSymbol: edgeReadSymbol,
					writeSymbol: edgeWriteSymbol,
					direction: edgeDirection
				};
				currentEdges.push(newEdge);
			}

			const graphRef = doc(db, 'graphs', graph._id);

			const newAlphabets = new Set(graph.alphabet || []);
			let alphabetChanged = false;
			if (edgeReadSymbol && !newAlphabets.has(edgeReadSymbol)) {
				newAlphabets.add(edgeReadSymbol);
				alphabetChanged = true;
			}
			if (edgeWriteSymbol && !newAlphabets.has(edgeWriteSymbol)) {
				newAlphabets.add(edgeWriteSymbol);
				alphabetChanged = true;
			}

			const updateData: any = { edges: currentEdges };
			if (alphabetChanged) {
				updateData.alphabet = Array.from(newAlphabets);
			}

			await updateDoc(graphRef, updateData);

			resetForm();
		} catch (err: any) {
			console.error('Failed to save edge:', err);
			setError('Failed to save edge connection.');
		} finally {
			setLoading(false);
		}
	};

	const handleAiGenerate = async () => {
		if (!aiPrompt.trim()) {
			setAiError('Please enter a description for your Turing Machine.');
			return;
		}
		if (!user) {
			setAiError('Please sign in to use AI generation.');
			return;
		}

		setAiLoading(true);
		setAiError('');

		try {
			const idToken = await user.getIdToken();
			const res = await fetch('/api/generate-graph', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${idToken}`
				},
				body: JSON.stringify({ prompt: aiPrompt })
			});

			const data = await res.json();

			if (!res.ok) {
				throw new Error(data.error || 'Failed to generate graph via AI');
			}

			if (data.success && data.graph) {
				const generatedGraph = data.graph;

				// Validate structure roughly
				if (!generatedGraph.vertices || !generatedGraph.edges) {
					throw new Error('AI returned an invalid graph structure.');
				}

				const graphRef = doc(db, 'graphs', graph._id);
				await updateDoc(graphRef, {
					vertices: generatedGraph.vertices,
					edges: generatedGraph.edges,
					// Merge generated alphabet if provided, else keep existing
					alphabet: generatedGraph.alphabet || displayAlphabets
				});

				setAiPrompt('');
				setCurrentView('menu'); // Send user back to see the results
			} else {
				throw new Error('No graph returned from AI');
			}
		} catch (err: any) {
			console.error('AI Generation Error:', err);
			setAiError(err.message || 'There was an error generating the machine. Try again.');
		} finally {
			setAiLoading(false);
		}
	};

	const outgoingEdges = (graph.edges || []).filter((e) => e.source === selectedNodeId);

	return (
		<Box
			sx={{
				width: { xs: '100%', sm: 280 },
				flexShrink: 0,
				borderRight: { sm: '1px solid' },
				borderTop: { xs: '1px solid', sm: 'none' }, // Added border top on mobile since it's below the graph now
				borderColor: 'divider',
				bgcolor: 'rgba(255, 255, 255, 0.6)',
				backdropFilter: 'blur(12px)',
				display: 'flex',
				flexDirection: 'column',
				height: { xs: 'auto', sm: '100%' }, // Takes auto up to maxHeight on xs, full height on sm
				maxHeight: { xs: '45dvh', sm: 'none' }, // Maximum 45% viewport height on mobile
				overflowY: 'auto', // Allow scrolling within the sidebar on mobile
				p: 2
			}}
		>
			{selectedNodeId ? (
				<>
					<Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
						<Button
							size="small"
							onClick={() => setSelectedNodeId?.(null)}
							sx={{ minWidth: 'auto', p: 0.5, mr: 1, color: 'text.secondary' }}
						>
							<Typography variant="body2" sx={{ fontWeight: 600 }}>
								← Cancel
							</Typography>
						</Button>
						<Typography
							variant="overline"
							sx={{ color: 'text.primary', fontWeight: 800, letterSpacing: 1.5 }}
						>
							NODE: {selectedNodeId}
						</Typography>
					</Box>
					<Divider sx={{ mb: 3 }} />

					<Typography variant="body2" color="text.secondary" sx={{ mb: 3, fontWeight: 500 }}>
						{readOnly
							? `View transition rules originating from node `
							: `View or manage transition rules originating from node `}
						<b>{selectedNodeId}</b>.
					</Typography>

					{outgoingEdges.length > 0 && (
						<Box sx={{ mb: 4 }}>
							<Typography
								variant="overline"
								sx={{ color: 'text.secondary', fontWeight: 800, mb: 1, display: 'block' }}
							>
								EXISTING TRANSITIONS
							</Typography>
							<List sx={{ px: 0 }}>
								{outgoingEdges.map((edge) => (
									<ListItem
										key={edge.id}
										sx={{
											px: 1.5,
											py: 1,
											borderRadius: 2,
											border: '1px solid',
											borderColor: 'divider',
											mb: 1,
											display: 'flex',
											justifyContent: 'space-between',
											alignItems: 'center'
										}}
									>
										<Box>
											<Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>
												{edge.readSymbol} → {edge.writeSymbol}, {edge.direction}
											</Typography>
											<Typography variant="caption" color="text.secondary">
												Target: <b>{edge.target}</b>
											</Typography>
										</Box>
										<Box>
											{!readOnly && (
												<>
													<IconButton
														size="small"
														color="primary"
														onClick={() => handleEditEdge(edge)}
														disabled={loading}
														sx={{ mr: 0.5 }}
													>
														<EditIcon fontSize="small" />
													</IconButton>
													<IconButton
														size="small"
														color="error"
														onClick={() => handleDeleteEdge(edge.id)}
														disabled={loading}
													>
														<DeleteIcon fontSize="small" />
													</IconButton>
												</>
											)}
										</Box>
									</ListItem>
								))}
							</List>
						</Box>
					)}

					{!readOnly && (
						<>
							<Divider sx={{ mb: 3 }} />

							<Box
								sx={{
									display: 'flex',
									justifyContent: 'space-between',
									alignItems: 'center',
									mb: 2
								}}
							>
								<Typography
									variant="overline"
									sx={{ color: 'text.secondary', fontWeight: 800, mb: 0, display: 'block' }}
								>
									{editingEdgeId ? 'EDIT TRANSITION' : 'ADD NEW TRANSITION'}
								</Typography>
								{editingEdgeId && (
									<Button size="small" onClick={resetForm} sx={{ textTransform: 'none' }}>
										Cancel Edit
									</Button>
								)}
							</Box>

							{error && (
								<Typography variant="caption" color="error" sx={{ mb: 2, display: 'block' }}>
									{error}
								</Typography>
							)}

							<Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, flexGrow: 1 }}>
								<FormControl fullWidth size="small">
									<Autocomplete
										freeSolo
										options={displayAlphabets}
										value={edgeReadSymbol}
										onChange={(_e: any, newValue: any) => {
											if (typeof newValue === 'string') {
												setEdgeReadSymbol(newValue.startsWith('Add ') ? newValue.slice(4) : newValue);
											} else if (newValue && (newValue as any).inputValue) {
												setEdgeReadSymbol((newValue as any).inputValue);
											} else {
												setEdgeReadSymbol('Λ');
											}
										}}
										filterOptions={(options: string[], params: any) => {
											const filtered = filter(options, params);
											const { inputValue } = params;
											// Suggest the creation of a new value
											const isExisting = options.some((option) => inputValue === option);
											if (inputValue !== '' && !isExisting) {
												filtered.push(`Add ${inputValue}` as any);
											}
											return filtered;
										}}
										getOptionLabel={(option: any) => {
											// e.g. value selected with "Add xxx" option
											if (typeof option === 'string') {
												if (option.startsWith('Add ')) {
													return option.slice(4);
												}
												return option;
											}
											if ((option as any).inputValue) {
												return (option as any).inputValue;
											}
											return option as string; // fallback
										}}
										onInputChange={(_e: any, newInputValue: string) => {
											setEdgeReadSymbol(newInputValue || 'Λ');
										}}
										renderInput={(params: any) => (
											<TextField
												{...params}
												label="When it reads..."
												variant="outlined"
												size="small"
											/>
										)}
									/>
								</FormControl>

								<FormControl fullWidth size="small">
									<Autocomplete
										freeSolo
										options={displayAlphabets}
										value={edgeWriteSymbol}
										onChange={(_e: any, newValue: any) => {
											if (typeof newValue === 'string') {
												setEdgeWriteSymbol(newValue.startsWith('Add ') ? newValue.slice(4) : newValue);
											} else if (newValue && (newValue as any).inputValue) {
												setEdgeWriteSymbol((newValue as any).inputValue);
											} else {
												setEdgeWriteSymbol('Λ');
											}
										}}
										filterOptions={(options: string[], params: any) => {
											const filtered = filter(options, params);
											const { inputValue } = params;
											const isExisting = options.some((option) => inputValue === option);
											if (inputValue !== '' && !isExisting) {
												filtered.push(`Add ${inputValue}` as any);
											}
											return filtered;
										}}
										getOptionLabel={(option: any) => {
											if (typeof option === 'string') {
												if (option.startsWith('Add ')) {
													return option.slice(4);
												}
												return option;
											}
											if ((option as any).inputValue) {
												return (option as any).inputValue;
											}
											return option as string;
										}}
										onInputChange={(_e: any, newInputValue: string) => {
											setEdgeWriteSymbol(newInputValue || 'Λ');
										}}
										renderInput={(params: any) => (
											<TextField
												{...params}
												label="Change it with..."
												variant="outlined"
												size="small"
											/>
										)}
									/>
								</FormControl>

								<FormControl fullWidth size="small">
									<InputLabel id="direction-label">Go direction...</InputLabel>
									<Select
										labelId="direction-label"
										value={edgeDirection}
										label="Go direction..."
										onChange={(e) => setEdgeDirection(e.target.value as 'L' | 'R' | 'S')}
									>
										<MenuItem value="L">Left (L)</MenuItem>
										<MenuItem value="R">Right (R)</MenuItem>
										<MenuItem value="S">Stay (S)</MenuItem>
									</Select>
								</FormControl>

								<FormControl fullWidth size="small">
									<InputLabel id="target-node-label">And redirect to...</InputLabel>
									<Select
										labelId="target-node-label"
										value={edgeTargetNode}
										label="And redirect to..."
										onChange={(e) => setEdgeTargetNode(e.target.value)}
									>
										{displayVertices.map((v) => (
											<MenuItem key={v.id} value={v.id}>
												{v.id}
											</MenuItem>
										))}
									</Select>
								</FormControl>

								<Button
									variant="contained"
									color="primary"
									fullWidth
									sx={{ fontWeight: 800, py: 1 }}
									onClick={handleSaveEdge}
									disabled={loading || !edgeTargetNode}
								>
									{loading ? (
										<CircularProgress size={24} color="inherit" />
									) : editingEdgeId ? (
										'Update Transition'
									) : (
										'Save Transition'
									)}
								</Button>
							</Box>
						</>
					)}
				</>
			) : currentView === 'reviews' ? (
				<>
					<Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
						<Button
							size="small"
							onClick={() => {
								setCurrentView('menu');
								setError('');
							}}
							sx={{ minWidth: 'auto', p: 0.5, mr: 1, color: 'text.secondary' }}
						>
							<Typography variant="body2" sx={{ fontWeight: 600 }}>
								← Back
							</Typography>
						</Button>
						<Typography
							variant="overline"
							sx={{ color: 'text.primary', fontWeight: 800, letterSpacing: 1.5 }}
						>
							COMMUNITY REVIEWS
						</Typography>
					</Box>

					<Box
						sx={{
							px: 1,
							display: 'flex',
							flexDirection: 'column',
							height: '100%',
							overflow: 'hidden'
						}}
					>
						{/* Review Submission Form (only for non-owners who haven't reviewed) */}
						{readOnly && user && !reviews.some((r) => r.user_id === user.uid) && (
							<Box
								sx={{
									p: 2,
									mb: 3,
									borderRadius: 3,
									bgcolor: 'rgba(0,0,0,0.02)',
									border: '1px solid',
									borderColor: 'divider'
								}}
							>
								<Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
									Rate this solution
								</Typography>

								<FormControl fullWidth size="small" sx={{ mb: 2 }}>
									<InputLabel id="rating-label">Your Verdict</InputLabel>
									<Select
										labelId="rating-label"
										value={newRating}
										label="Your Verdict"
										onChange={(e) => setNewRating(Number(e.target.value))}
									>
										<MenuItem value={4}>Best solution</MenuItem>
										<MenuItem value={3}>Correct, but can be improved</MenuItem>
										<MenuItem value={2}>Works in some cases</MenuItem>
										<MenuItem value={1}>Fully wrong</MenuItem>
									</Select>
								</FormControl>

								<TextField
									fullWidth
									multiline
									rows={2}
									placeholder="Leave a comment... (optional)"
									variant="outlined"
									size="small"
									value={newComment}
									onChange={(e) => setNewComment(e.target.value)}
									sx={{ mb: 2 }}
								/>

								{error && (
									<Typography variant="caption" color="error" sx={{ mb: 1.5, display: 'block' }}>
										{error}
									</Typography>
								)}

								<Button
									variant="contained"
									fullWidth
									onClick={handleSaveReview}
									disabled={reviewLoading || newRating === 0}
									sx={{ fontWeight: 800, textTransform: 'none' }}
								>
									{reviewLoading ? <CircularProgress size={20} color="inherit" /> : 'Submit Review'}
								</Button>
							</Box>
						)}

						<Typography variant="overline" sx={{ fontWeight: 800, color: 'text.secondary', mb: 1 }}>
							{reviews.length > 0 ? `LATEST REVIEWS (${reviews.length})` : 'LATEST REVIEWS'}
						</Typography>

						<Box sx={{ flexGrow: 1, overflowY: 'auto', pb: 2 }}>
							{reviews.length === 0 ? (
								<Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
									No one has reviewed this machine yet.
								</Typography>
							) : (
								<List disablePadding>
									{reviews.map((rev) => {
										const getRatingLabel = (r: number) => {
											if (r === 4) return 'Best solution';
											if (r === 3) return 'Correct, but can be improved';
											if (r === 2) return 'Works in some cases';
											if (r === 1) return 'Fully wrong';
											return '';
										};
										const getRatingColor = (r: number) => {
											if (r === 4) return 'success.main';
											if (r === 3) return 'info.main';
											if (r === 2) return 'warning.main';
											if (r === 1) return 'error.main';
											return 'text.secondary';
										};

										return (
											<ListItem
												key={rev.id}
												disablePadding
												sx={{
													mb: 2,
													display: 'flex',
													flexDirection: 'column',
													alignItems: 'flex-start',
													p: 1.5,
													borderRadius: 2,
													bgcolor: 'white',
													border: '1px solid',
													borderColor: 'divider'
												}}
											>
												<Box
													sx={{
														display: 'flex',
														justifyContent: 'space-between',
														width: '100%',
														mb: 0.5
													}}
												>
													<Typography variant="caption" fontWeight={800} color="primary.main">
														{rev.user_email?.split('@')[0]}
													</Typography>
													<Typography variant="caption" color="text.secondary">
														{rev.createdAt?.toDate
															? rev.createdAt.toDate().toLocaleDateString()
															: 'Just now'}
													</Typography>
												</Box>

												<Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
													<Typography
														variant="caption"
														fontWeight={900}
														sx={{
															color: getRatingColor(rev.rating),
															px: 1,
															py: 0.2,
															borderRadius: 1,
															bgcolor: `${getRatingColor(rev.rating).split('.')[0]}.50`,
															border: '1px solid',
															borderColor: `${getRatingColor(rev.rating).split('.')[0]}.100`
														}}
													>
														{getRatingLabel(rev.rating)}
													</Typography>
												</Box>

												{rev.comment && (
													<Typography
														variant="body2"
														sx={{ color: 'text.primary', fontSize: '0.8rem' }}
													>
														{rev.comment}
													</Typography>
												)}
											</ListItem>
										);
									})}
								</List>
							)}
						</Box>
					</Box>
				</>
			) : currentView === 'menu' ? (
				<>
					<Box
						sx={{
							p: 2,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'space-between',
							borderBottom: '1px solid',
							borderColor: 'divider'
						}}
					>
						<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
							<Typography
								variant="h6"
								fontWeight={800}
								color="text.primary"
								sx={{ wordBreak: 'break-word', lineHeight: 1.2 }}
							>
								{graph.name}
							</Typography>
						</Box>
						<Box sx={{ display: 'flex', gap: 0.5 }}>
							{!readOnly && onRenameGraph && (
								<IconButton size="small" onClick={onRenameGraph} title="Rename Graph">
									<EditIcon fontSize="small" sx={{ color: 'text.secondary' }} />
								</IconButton>
							)}
							{!readOnly && onDeleteGraph && (
								<IconButton size="small" onClick={onDeleteGraph} title="Delete Graph" color="error">
									<DeleteIcon fontSize="small" />
								</IconButton>
							)}
						</Box>
					</Box>
					<Typography
						variant="overline"
						sx={{
							px: 2,
							mt: 2,
							color: 'text.secondary',
							fontWeight: 800,
							letterSpacing: 1.5,
							mb: 1,
							display: 'block'
						}}
					>
						OPTIONS
					</Typography>
					<List sx={{ px: 0 }}>
						{!readOnly && (
							<ListItem disablePadding sx={{ mb: 1, px: 2, py: 1 }}>
								<FormControl fullWidth size="small">
									<InputLabel id="visibility-label">Graph Visibility</InputLabel>
									<Select
										labelId="visibility-label"
										value={graph.visibility || (graph.is_public ? 'public' : 'private')}
										label="Graph Visibility"
										onChange={(e) => handleVisibilityChange(e.target.value as any)}
										sx={{ borderRadius: 2 }}
									>
										<MenuItem value="private">
											<Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
												<LockIcon fontSize="small" color="action" />
												<Box>
													<Typography variant="body2" fontWeight={600}>
														Private
													</Typography>
													<Typography variant="caption" color="text.secondary">
														Only you can see this
													</Typography>
												</Box>
											</Box>
										</MenuItem>
										{userData?.role === 'admin' && (
											<MenuItem value="friends">
												<Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
													<GroupIcon fontSize="small" color="primary" />
													<Box>
														<Typography variant="body2" fontWeight={600}>
															Friends
														</Typography>
														<Typography variant="caption" color="text.secondary">
															Friends can view and simulate
														</Typography>
													</Box>
												</Box>
											</MenuItem>
										)}
										<MenuItem value="public">
											<Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
												<PublicIcon fontSize="small" color="success" />
												<Box>
													<Typography variant="body2" fontWeight={600}>
														Public
													</Typography>
													<Typography variant="caption" color="text.secondary">
														Anyone can view and simulate
													</Typography>
												</Box>
											</Box>
										</MenuItem>
									</Select>
								</FormControl>
							</ListItem>
						)}
						<ListItem disablePadding sx={{ mb: 1 }}>
							<Box
								onClick={() => setCurrentView('alphabet')}
								sx={{
									display: 'flex',
									alignItems: 'center',
									width: '100%',
									px: 2,
									py: 1.5,
									borderRadius: 2,
									cursor: 'pointer',
									transition: 'background-color 0.2s',
									'&:hover': { bgcolor: 'rgba(0,0,0,0.04)' }
								}}
							>
								<ListItemIcon sx={{ minWidth: 40, color: 'text.primary' }}>
									<AbcIcon />
								</ListItemIcon>
								<ListItemText
									primary="Alphabet"
									primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
								/>
							</Box>
						</ListItem>
						<ListItem disablePadding sx={{ mb: 1 }}>
							<Box
								onClick={() => setCurrentView('vertices')}
								sx={{
									display: 'flex',
									alignItems: 'center',
									width: '100%',
									px: 2,
									py: 1.5,
									borderRadius: 2,
									cursor: 'pointer',
									transition: 'background-color 0.2s',
									'&:hover': { bgcolor: 'rgba(0,0,0,0.04)' }
								}}
							>
								<ListItemIcon sx={{ minWidth: 40, color: 'text.primary' }}>
									<CircleIcon sx={{ fontSize: 16 }} />
								</ListItemIcon>
								<ListItemText
									primary="Vertices (States)"
									primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
								/>
							</Box>
						</ListItem>
						{!readOnly && (
							<ListItem disablePadding sx={{ mb: 1 }}>
								<Box
									onClick={() => setCurrentView('assistant')}
									sx={{
										display: 'flex',
										alignItems: 'center',
										width: '100%',
										px: 2,
										py: 1.5,
										borderRadius: 2,
										cursor: 'pointer',
										transition: 'background-color 0.2s',
										bgcolor: 'secondary.50',
										border: '1px solid',
										borderColor: 'secondary.100',
										'&:hover': { bgcolor: 'secondary.100' }
									}}
								>
									<ListItemIcon sx={{ minWidth: 40, color: 'secondary.main' }}>
										<AutoAwesomeIcon />
									</ListItemIcon>
									<ListItemText
										primary="Gemini AI Builder"
										primaryTypographyProps={{
											variant: 'body2',
											fontWeight: 700,
											color: 'secondary.main'
										}}
									/>
								</Box>
							</ListItem>
						)}
						{!readOnly && (
							<ListItem disablePadding sx={{ mb: 1 }}>
								<Box
									onClick={() => setCurrentView('importGraph')}
									sx={{
										display: 'flex',
										alignItems: 'center',
										width: '100%',
										px: 2,
										py: 1.5,
										borderRadius: 2,
										cursor: 'pointer',
										transition: 'background-color 0.2s',
										bgcolor: 'success.50',
										border: '1px solid',
										borderColor: 'success.100',
										'&:hover': { bgcolor: 'success.100' }
									}}
								>
									<ListItemIcon sx={{ minWidth: 40, color: 'success.main' }}>
										<AddIcon />
									</ListItemIcon>
									<ListItemText
										primary="Import Sub-Graph"
										primaryTypographyProps={{
											variant: 'body2',
											fontWeight: 700,
											color: 'success.main'
										}}
									/>
								</Box>
							</ListItem>
						)}
						<ListItem disablePadding sx={{ mb: 1 }}>
							<Box
								onClick={() => setCurrentView('simulation')}
								sx={{
									display: 'flex',
									alignItems: 'center',
									width: '100%',
									px: 2,
									py: 1.5,
									borderRadius: 2,
									cursor: 'pointer',
									transition: 'background-color 0.2s',
									bgcolor: 'primary.50',
									border: '1px solid',
									borderColor: 'primary.100',
									'&:hover': { bgcolor: 'primary.100' }
								}}
							>
								<ListItemIcon sx={{ minWidth: 40, color: 'primary.main' }}>
									<PlayArrowIcon />
								</ListItemIcon>
								<ListItemText
									primary="Simulation Engine"
									primaryTypographyProps={{
										variant: 'body2',
										fontWeight: 700,
										color: 'primary.main'
									}}
								/>
							</Box>
						</ListItem>
						<ListItem disablePadding sx={{ mb: 1 }}>
							<Box
								onClick={() => setCurrentView('reviews')}
								sx={{
									display: 'flex',
									alignItems: 'center',
									width: '100%',
									px: 2,
									py: 1.5,
									borderRadius: 2,
									cursor: 'pointer',
									transition: 'background-color 0.2s',
									'&:hover': { bgcolor: 'rgba(0,0,0,0.04)' }
								}}
							>
								<ListItemIcon sx={{ minWidth: 40, color: 'text.primary' }}>
									<RateReviewIcon />
								</ListItemIcon>
								<ListItemText
									primary="Community Reviews"
									secondary={reviews.length > 0 ? `${reviews.length} total` : 'No reviews yet'}
									primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
									secondaryTypographyProps={{ variant: 'caption' }}
								/>
							</Box>
						</ListItem>
					</List>

					{/* Manage Imports Section */}
					{!readOnly && (
						<>
							<Typography
								variant="overline"
								sx={{
									px: 2,
									mt: 3,
									color: 'text.secondary',
									fontWeight: 800,
									letterSpacing: 1.5,
									mb: 1,
									display: 'block'
								}}
							>
								CURRENT IMPORTS
							</Typography>
							<List sx={{ px: 0 }}>
								{(() => {
									const groupsMap = new Map<number, string>();
									(graph.vertices || []).forEach((v: any) => {
										if (v.importedGroupSuffix) {
											groupsMap.set(
												v.importedGroupSuffix,
												v.importedFromName || `Sub-Graph (_${v.importedGroupSuffix})`
											);
										}
									});
									const groups = Array.from(groupsMap.entries()).map(([suffix, name]) => ({
										suffix,
										name
									}));

									if (groups.length === 0) {
										return (
											<Typography variant="caption" sx={{ px: 2, color: 'text.secondary', display: 'block', mt: 1 }}>
												No graphs imported into this workspace.
											</Typography>
										);
									}

									return groups.map((grp) => (
										<ListItem
											key={grp.suffix}
											sx={{
												px: 2,
												py: 1,
												borderBottom: '1px solid',
												borderColor: 'divider',
												display: 'flex',
												justifyContent: 'space-between',
												alignItems: 'center'
											}}
										>
											<Box>
												<Typography variant="body2" fontWeight={700}>
													{grp.name}
												</Typography>
												<Typography variant="caption" color="text.secondary">
													Suffix: _{grp.suffix}
												</Typography>
											</Box>
											<IconButton
												size="small"
												color="error"
												onClick={() => handleDeleteImportsBySuffix(grp.suffix)}
												disabled={loading}
											>
												<DeleteIcon fontSize="small" />
											</IconButton>
										</ListItem>
									));
								})()}
							</List>
						</>
					)}
				</>
			) : currentView === 'importGraph' ? (
				<>
					<Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
						<Button
							size="small"
							onClick={() => {
								setCurrentView('menu');
								setError('');
							}}
							sx={{ minWidth: 'auto', p: 0.5, mr: 1, color: 'text.secondary' }}
						>
							<Typography variant="body2" sx={{ fontWeight: 600 }}>
								← Back
							</Typography>
						</Button>
						<Typography
							variant="overline"
							sx={{ color: 'success.main', fontWeight: 800, letterSpacing: 1.5 }}
						>
							IMPORT SUB-GRAPH
						</Typography>
					</Box>

					<Box sx={{ px: 1, flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
						<Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
							Select one of your existing graphs to merge into this workspace. All vertex nodes will be renamed to avoid collision.
						</Typography>

						{userGraphsLoading ? (
							<Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
								<CircularProgress size={24} />
							</Box>
						) : userGraphs.length === 0 ? (
							<Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
								You have no other graphs to import.
							</Typography>
						) : (
							<List disablePadding>
								{userGraphs.map((ug) => (
									<ListItem
										key={ug._id}
										sx={{
											mb: 1,
											borderRadius: 2,
											border: '1px solid',
											borderColor: 'divider',
											bgcolor: 'white',
											'&:hover': { bgcolor: 'rgba(0,0,0,0.02)' }
										}}
									>
										<ListItemText
											primary={ug.name}
											secondary={`Nodes: ${ug.vertices?.length || 0} | Edges: ${ug.edges?.length || 0}`}
											primaryTypographyProps={{ variant: 'body2', fontWeight: 700 }}
											secondaryTypographyProps={{ variant: 'caption' }}
										/>
										<Button
											size="small"
											variant="contained"
											color="success"
											onClick={() => handleImportGraph(ug)}
											disabled={loading}
											sx={{ fontWeight: 800, px: 1.5 }}
										>
											Import
										</Button>
									</ListItem>
								))}
							</List>
						)}
					</Box>
				</>
			) : currentView === 'assistant' ? (
				<>
					<Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
						<Button
							size="small"
							onClick={() => {
								setCurrentView('menu');
								setAiError('');
								setAiPrompt('');
							}}
							sx={{ minWidth: 'auto', p: 0.5, mr: 1, color: 'text.secondary' }}
						>
							<Typography variant="body2" sx={{ fontWeight: 600 }}>
								← Back
							</Typography>
						</Button>
						<Typography
							variant="overline"
							sx={{ color: 'secondary.main', fontWeight: 800, letterSpacing: 1.5 }}
						>
							AI GRAPH BUILDER
						</Typography>
					</Box>

					<Box sx={{ px: 1, flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
						<Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
							Describe the Turing Machine you want to build. Gemini will generate the vertices and
							edge transitions instantly.
						</Typography>

						{aiError && (
							<Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
								{aiError}
							</Alert>
						)}

						<TextField
							fullWidth
							multiline
							minRows={4}
							placeholder="e.g. Build a Turing Machine that computes f(x) = 2x where x is unary 1s."
							variant="outlined"
							value={aiPrompt}
							onChange={(e) => setAiPrompt(e.target.value)}
							disabled={aiLoading}
							sx={{ mb: 3 }}
						/>

						<Button
							variant="contained"
							color="secondary"
							fullWidth
							startIcon={!aiLoading && <AutoAwesomeIcon />}
							onClick={handleAiGenerate}
							disabled={aiLoading || !aiPrompt.trim()}
							sx={{
								py: 1.5,
								fontWeight: 800,
								textTransform: 'none',
								fontSize: '1rem',
								boxShadow: '0 4px 14px 0 rgba(168, 85, 247, 0.39)',
								borderRadius: 2,
								mb: 2
							}}
						>
							{aiLoading ? <CircularProgress size={24} color="inherit" /> : 'Generate with Gemini'}
						</Button>

						<Typography
							variant="caption"
							color="text.secondary"
							sx={{ textAlign: 'center', opacity: 0.8 }}
						>
							Gemini models can make mistakes on complex logic. Please verify the generated state
							machine.
						</Typography>
					</Box>
				</>
			) : currentView === 'simulation' ? (
				<>
					<Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
						<Button
							size="small"
							onClick={() => {
								setCurrentView('menu');
								setError('');
							}}
							sx={{ minWidth: 'auto', p: 0.5, mr: 1, color: 'text.secondary' }}
						>
							<Typography variant="body2" sx={{ fontWeight: 600 }}>
								← Back
							</Typography>
						</Button>
						<Typography
							variant="overline"
							sx={{ color: 'primary.main', fontWeight: 800, letterSpacing: 1.5 }}
						>
							SIMULATION
						</Typography>
					</Box>

					{simulationStatus === 'uninitialized' ? (
						<Box sx={{ px: 1 }}>
							<Typography
								variant="body2"
								color="text.secondary"
								sx={{ mb: 2, fontStyle: 'italic' }}
							>
								Enter the values for X, Y, and Z to initialize the tape with unary numbers separated
								by an '*'.
							</Typography>
							<TextField
								fullWidth
								variant="outlined"
								size="small"
								label="X"
								type="number"
								InputProps={{ inputProps: { min: 0 } }}
								value={simX}
								onChange={(e) => setSimX(e.target.value)}
								sx={{ mb: 2 }}
							/>
							<TextField
								fullWidth
								variant="outlined"
								size="small"
								label="Y (Optional)"
								type="number"
								InputProps={{ inputProps: { min: 0 } }}
								value={simY}
								onChange={(e) => setSimY(e.target.value)}
								sx={{ mb: 2 }}
							/>
							<TextField
								fullWidth
								variant="outlined"
								size="small"
								label="Z (Optional)"
								type="number"
								InputProps={{ inputProps: { min: 0 } }}
								value={simZ}
								onChange={(e) => setSimZ(e.target.value)}
								sx={{ mb: 3 }}
							/>
							<Button
								variant="contained"
								color="primary"
								fullWidth
								sx={{
									fontWeight: 800,
									py: 1.5,
									borderRadius: 3,
									mb: 4,
									textTransform: 'none',
									boxShadow: '0 4px 14px 0 rgba(25, 118, 210, 0.3)'
								}}
								onClick={() => {
									if (onInitSimulation) onInitSimulation(simX, simY, simZ);
								}}
							>
								Initialize Tape
							</Button>

							<Divider sx={{ mb: 3 }} />

							<Box>
								<Typography
									variant="overline"
									sx={{ fontWeight: 800, color: 'text.secondary', mb: 2, display: 'block' }}
								>
									OR LOAD FROM SAVED
								</Typography>

								{graph.testCases && graph.testCases.length > 0 ? (
									<List sx={{ p: 0 }}>
										{graph.testCases.map((tc) => (
											<ListItem
												key={tc.id}
												sx={{
													p: 1.5,
													borderRadius: 3,
													bgcolor: 'white',
													border: '1px solid',
													borderColor: 'divider',
													mb: 1.5,
													display: 'flex',
													justifyContent: 'space-between',
													transition: 'all 0.2s ease-in-out',
													cursor: 'pointer',
													'&:hover': {
														borderColor: 'primary.light',
														boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
														transform: 'translateY(-2px)',
														bgcolor: 'primary.50'
													}
												}}
												onClick={() => {
													setSimX(tc.x);
													setSimY(tc.y || '');
													setSimZ(tc.z || '');
												}}
											>
												<Box sx={{ display: 'flex', alignItems: 'center' }}>
													<Box
														sx={{
															mr: 1.5,
															p: 0.8,
															borderRadius: 1.5,
															bgcolor: 'primary.50',
															color: 'primary.main',
															display: 'flex'
														}}
													>
														<PlayArrowIcon sx={{ fontSize: 16 }} />
													</Box>
													<Box>
														<Typography
															variant="body2"
															fontWeight={800}
															sx={{ fontFamily: 'monospace', color: 'text.primary' }}
														>
															X:{tc.x} {tc.y ? `Y:${tc.y}` : ''} {tc.z ? `Z:${tc.z}` : ''}
														</Typography>
													</Box>
												</Box>
												<IconButton
													size="small"
													color="primary"
													sx={{ bgcolor: 'white', border: '1px solid', borderColor: 'divider' }}
												>
													<SkipNextIcon fontSize="small" />
												</IconButton>
											</ListItem>
										))}
									</List>
								) : (
									<Box
										sx={{
											py: 3,
											textAlign: 'center',
											bgcolor: 'rgba(0,0,0,0.02)',
											borderRadius: 3,
											border: '1px dashed',
											borderColor: 'divider'
										}}
									>
										<Typography
											variant="caption"
											color="text.secondary"
											sx={{ fontStyle: 'italic' }}
										>
											No saved cases yet
										</Typography>
									</Box>
								)}
							</Box>
						</Box>
					) : (
						<Box sx={{ px: 1 }}>
							<Box
								sx={{
									p: 2.5,
									background:
										simulationStatus === 'error'
											? 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)'
											: simulationStatus === 'halted'
												? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)'
												: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
									borderRadius: 4,
									border: '2px solid',
									borderColor:
										simulationStatus === 'error'
											? 'error.200'
											: simulationStatus === 'halted'
												? 'success.200'
												: 'primary.200',
									mb: 4,
									textAlign: 'center',
									boxShadow: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.05)'
								}}
							>
								<Typography
									variant="overline"
									sx={{
										fontWeight: 800,
										color: 'text.secondary',
										letterSpacing: 2,
										display: 'block',
										mb: 0.5
									}}
								>
									SYSTEM STATUS
								</Typography>
								<Typography
									variant="h5"
									sx={{
										fontWeight: 900,
										color:
											simulationStatus === 'error'
												? 'error.main'
												: simulationStatus === 'halted'
													? 'success.main'
													: 'primary.main',
										textTransform: 'uppercase'
									}}
								>
									{simulationStatus === 'error' ? 'Infinite Loop' : simulationStatus}
								</Typography>
							</Box>

							<Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, mb: 2 }}>
								{simulationStatus === 'running' ? (
									<Button
										variant="contained"
										color="warning"
										startIcon={<StopIcon sx={{ fontSize: '1rem !important' }} />}
										onClick={onPauseSimulation}
										sx={{
											fontWeight: 800,
											borderRadius: 2.5,
											textTransform: 'none',
											px: 1,
											minWidth: 0,
											boxShadow: '0 4px 12px rgba(237, 108, 2, 0.2)'
										}}
									>
										Pause
									</Button>
								) : (
									<Button
										variant="contained"
										color="primary"
										startIcon={<PlayArrowIcon sx={{ fontSize: '1rem !important' }} />}
										onClick={onPlaySimulation}
										disabled={simulationStatus === 'halted' || simulationStatus === 'error'}
										sx={{
											fontWeight: 800,
											borderRadius: 2.5,
											textTransform: 'none',
											px: 1,
											minWidth: 0,
											boxShadow: '0 4px 12px rgba(25, 118, 210, 0.2)'
										}}
									>
										Play
									</Button>
								)}
								<Button
									variant="outlined"
									color="primary"
									startIcon={<SkipNextIcon sx={{ fontSize: '1rem !important' }} />}
									onClick={onStepSimulation}
									disabled={
										simulationStatus === 'running' ||
										simulationStatus === 'halted' ||
										simulationStatus === 'error'
									}
									sx={{
										fontWeight: 800,
										borderRadius: 2.5,
										textTransform: 'none',
										px: 1,
										minWidth: 0
									}}
								>
									Step
								</Button>
								<Button
									variant="outlined"
									color="primary"
									startIcon={<AutoAwesomeIcon sx={{ fontSize: '1rem !important' }} />}
									onClick={onFinishSimulation}
									disabled={
										simulationStatus === 'running' ||
										simulationStatus === 'halted' ||
										simulationStatus === 'error'
									}
									sx={{
										fontWeight: 800,
										borderRadius: 2.5,
										textTransform: 'none',
										px: 1,
										minWidth: 0
									}}
								>
									Finish
								</Button>
							</Box>

							<Button
								variant="text"
								color="error"
								fullWidth
								startIcon={<RefreshIcon />}
								onClick={onResetSimulation}
								sx={{
									fontWeight: 800,
									mb: 4,
									textTransform: 'none',
									opacity: 0.8,
									'&:hover': { opacity: 1 }
								}}
							>
								Reset Simulation
							</Button>

							<Divider sx={{ mb: 3 }} />

							<Box sx={{ mb: 3 }}>
								<Box
									sx={{
										display: 'flex',
										justifyContent: 'space-between',
										alignItems: 'center',
										mb: 2
									}}
								>
									<Typography variant="overline" sx={{ fontWeight: 800, color: 'text.secondary' }}>
										TEST CASES
									</Typography>
									{!readOnly && (
										<Button
											size="small"
											variant="outlined"
											onClick={() => onAddTestCase?.(simX, simY, simZ)}
											sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
										>
											Save Current
										</Button>
									)}
								</Box>

								{graph.testCases && graph.testCases.length > 0 ? (
									<List sx={{ p: 0 }}>
										{graph.testCases.map((tc) => (
											<ListItem
												key={tc.id}
												sx={{
													p: 1.5,
													borderRadius: 3,
													bgcolor: 'white',
													border: '1px solid',
													borderColor: 'divider',
													mb: 1.5,
													display: 'flex',
													justifyContent: 'space-between',
													transition: 'all 0.2s ease-in-out',
													'&:hover': {
														borderColor: 'primary.light',
														boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
														transform: 'translateY(-2px)'
													}
												}}
											>
												<Box sx={{ display: 'flex', alignItems: 'center' }}>
													<Box
														sx={{
															mr: 1.5,
															p: 0.8,
															borderRadius: 1.5,
															bgcolor: 'primary.50',
															color: 'primary.main',
															display: 'flex'
														}}
													>
														<PlayArrowIcon sx={{ fontSize: 16 }} />
													</Box>
													<Box>
														<Typography
															variant="body2"
															fontWeight={800}
															sx={{ fontFamily: 'monospace', color: 'text.primary' }}
														>
															X:{tc.x} {tc.y ? `Y:${tc.y}` : ''} {tc.z ? `Z:${tc.z}` : ''}
														</Typography>
													</Box>
												</Box>
												<Box sx={{ display: 'flex', gap: 0.5 }}>
													<Tooltip title="Run this test case">
														<IconButton
															size="small"
															color="primary"
															onClick={() => {
																setSimX(tc.x);
																setSimY(tc.y || '');
																setSimZ(tc.z || '');
																if (onInitSimulation)
																	onInitSimulation(tc.x, tc.y || '', tc.z || '');
															}}
															sx={{ bgcolor: 'primary.50', '&:hover': { bgcolor: 'primary.100' } }}
														>
															<PlayArrowIcon fontSize="small" />
														</IconButton>
													</Tooltip>
													{!readOnly && (
														<Tooltip title="Delete test case">
															<IconButton
																size="small"
																color="error"
																onClick={() => onDeleteTestCase?.(tc.id)}
																sx={{ '&:hover': { bgcolor: 'error.50' } }}
															>
																<DeleteIcon fontSize="small" />
															</IconButton>
														</Tooltip>
													)}
												</Box>
											</ListItem>
										))}
									</List>
								) : (
									<Box
										sx={{
											py: 4,
											textAlign: 'center',
											bgcolor: 'rgba(0,0,0,0.02)',
											borderRadius: 3,
											border: '1px dashed',
											borderColor: 'divider'
										}}
									>
										<Typography
											variant="caption"
											color="text.secondary"
											sx={{ fontStyle: 'italic', fontWeight: 500 }}
										>
											No test cases yet.
										</Typography>
									</Box>
								)}
							</Box>
						</Box>
					)}
				</>
			) : currentView === 'alphabet' ? (
				<>
					<Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
						<Button
							size="small"
							onClick={() => {
								setCurrentView('menu');
								setError('');
								setNewAlphabet('');
							}}
							sx={{ minWidth: 'auto', p: 0.5, mr: 1, color: 'text.secondary' }}
						>
							<Typography variant="body2" sx={{ fontWeight: 600 }}>
								← Back
							</Typography>
						</Button>
						<Typography
							variant="overline"
							sx={{ color: 'text.secondary', fontWeight: 800, letterSpacing: 1.5 }}
						>
							ALPHABET
						</Typography>
					</Box>

					{/* Form to append a new Alphabet Character */}
					{!readOnly && (
						<Box component="form" onSubmit={handleAddAlphabet} sx={{ px: 1, mb: 3 }}>
							<TextField
								fullWidth
								variant="outlined"
								size="small"
								placeholder="New alphabet..."
								value={newAlphabet}
								onChange={(e) => {
									setNewAlphabet(e.target.value);
									if (error) setError('');
								}}
								disabled={loading}
								error={!!error}
								helperText={error}
								InputProps={{
									sx: { borderRadius: 2, bgcolor: 'white' },
									endAdornment: (
										<InputAdornment position="end">
											<IconButton
												type="submit"
												edge="end"
												color="primary"
												disabled={loading || !newAlphabet.trim()}
											>
												<AddIcon />
											</IconButton>
										</InputAdornment>
									)
								}}
							/>
						</Box>
					)}

					{/* List of current Alphabets */}
					<Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
						<List sx={{ px: 0 }}>
							{displayAlphabets.map((item, index) => {
								const isDefault = defaultAlphabets.includes(item);
								return (
									<ListItem key={`${item}-${index}`} disablePadding sx={{ mb: 1 }}>
										<Box
											sx={{
												display: 'flex',
												alignItems: 'center',
												width: '100%',
												px: 2,
												py: 1,
												borderRadius: 2,
												bgcolor: 'transparent',
												border: '1px solid',
												borderColor: 'divider',
												transition: 'background-color 0.2s',
												'&:hover': {
													bgcolor: 'rgba(0,0,0,0.02)'
												}
											}}
										>
											<ListItemIcon sx={{ minWidth: 40, color: 'text.primary' }}>
												<AbcIcon fontSize="small" />
											</ListItemIcon>
											<ListItemText
												primary={item}
												primaryTypographyProps={{
													variant: 'body2',
													fontWeight: 600,
													fontFamily: 'monospace'
												}}
											/>
											{!isDefault && !readOnly && (
												<Button
													size="small"
													color="error"
													disabled={loading}
													onClick={() => handleDeleteAlphabet(item)}
													sx={{ minWidth: 'auto', p: 0.5, textTransform: 'none', fontWeight: 600 }}
												>
													Delete
												</Button>
											)}
										</Box>
									</ListItem>
								);
							})}
						</List>
					</Box>
				</>
			) : (
				<>
					<Box
						sx={{ display: 'flex', alignItems: 'center', mb: 2, justifyContent: 'space-between' }}
					>
						<Box sx={{ display: 'flex', alignItems: 'center' }}>
							<Button
								size="small"
								onClick={() => {
									setCurrentView('menu');
									setError('');
								}}
								sx={{ minWidth: 'auto', p: 0.5, mr: 1, color: 'text.secondary' }}
							>
								<Typography variant="body2" sx={{ fontWeight: 600 }}>
									← Back
								</Typography>
							</Button>
							<Typography
								variant="overline"
								sx={{ color: 'text.secondary', fontWeight: 800, letterSpacing: 1.5 }}
							>
								VERTICES
							</Typography>
						</Box>
						{!readOnly && (
							<Button
								size="small"
								variant="contained"
								disabled={loading}
								onClick={handleAddVertex}
								sx={{
									minWidth: 'auto',
									px: 1.5,
									py: 0.5,
									textTransform: 'none',
									fontWeight: 600,
									bgcolor: 'primary.main'
								}}
							>
								<AddIcon fontSize="small" sx={{ mr: 0.5 }} /> Add
							</Button>
						)}
					</Box>

					{error && (
						<Typography variant="caption" color="error" sx={{ px: 1, mb: 2, display: 'block' }}>
							{error}
						</Typography>
					)}

					{/* List of current Vertices */}
					<Box sx={{ flexGrow: 1, overflowY: 'auto', mt: 1 }}>
						{displayVertices.length === 0 ? (
							<Typography
								variant="body2"
								color="text.secondary"
								sx={{ px: 1, fontStyle: 'italic' }}
							>
								No vertices added yet.
							</Typography>
						) : (
							<List sx={{ px: 0 }}>
								{displayVertices.map((vertex) => {
									const isEditing = editingVertexId === vertex.id;

									return (
										<ListItem key={vertex.id} disablePadding sx={{ mb: 1 }}>
											<Box
												onClick={() => {
													if (!isEditing && setSelectedNodeId) {
														setSelectedNodeId(vertex.id);
													}
												}}
												sx={{
													display: 'flex',
													alignItems: 'center',
													width: '100%',
													px: 2,
													py: 1,
													borderRadius: 2,
													bgcolor: 'transparent',
													border: '1px solid',
													borderColor: isEditing ? 'primary.main' : 'divider',
													transition: 'all 0.2s',
													cursor: isEditing ? 'default' : 'pointer',
													'&:hover': {
														bgcolor: isEditing ? 'transparent' : 'rgba(0,0,0,0.02)'
													}
												}}
											>
												<ListItemIcon sx={{ minWidth: 40, color: 'primary.main' }}>
													<CircleIcon sx={{ fontSize: 18 }} />
												</ListItemIcon>

												{isEditing ? (
													<Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center' }}>
														<TextField
															variant="standard"
															size="small"
															value={editingVertexName}
															onChange={(e) => {
																setEditingVertexName(e.target.value);
																if (error) setError('');
															}}
															autoFocus
															disabled={loading}
															InputProps={{
																disableUnderline: true,
																sx: { fontWeight: 700, fontFamily: 'monospace', fontSize: '14px' }
															}}
															sx={{ flexGrow: 1 }}
															onKeyDown={(e) => {
																if (e.key === 'Enter') {
																	e.preventDefault();
																	handleSaveVertexName(vertex.id);
																} else if (e.key === 'Escape') {
																	setEditingVertexId(null);
																	setError('');
																}
															}}
														/>
														<Button
															size="small"
															color="primary"
															disabled={loading}
															onClick={() => handleSaveVertexName(vertex.id)}
															sx={{ minWidth: 'auto', p: 0.5, fontWeight: 700 }}
														>
															Save
														</Button>
														<Button
															size="small"
															color="inherit"
															disabled={loading}
															onClick={() => {
																setEditingVertexId(null);
																setError('');
															}}
															sx={{
																minWidth: 'auto',
																p: 0.5,
																fontWeight: 700,
																color: 'text.secondary'
															}}
														>
															Cancel
														</Button>
													</Box>
												) : (
													<>
														<ListItemText
															primary={vertex.id}
															primaryTypographyProps={{
																variant: 'body2',
																fontWeight: 700,
																fontFamily: 'monospace'
															}}
														/>
														{!readOnly && (
															<Box>
																<IconButton
																	size="small"
																	color="primary"
																	disabled={loading}
																	onClick={(e) => {
																		e.stopPropagation();
																		setEditingVertexId(vertex.id);
																		setEditingVertexName(vertex.id);
																		setError('');
																	}}
																	sx={{ mr: 0.5 }}
																>
																	<EditIcon fontSize="small" />
																</IconButton>
																<IconButton
																	size="small"
																	color="error"
																	disabled={loading}
																	onClick={(e) => {
																		e.stopPropagation();
																		handleDeleteVertex(vertex.id);
																	}}
																>
																	<DeleteIcon fontSize="small" />
																</IconButton>
															</Box>
														)}
													</>
												)}
											</Box>
										</ListItem>
									);
								})}
							</List>
						)}
					</Box>
				</>
			)}
		</Box>
	);
}
