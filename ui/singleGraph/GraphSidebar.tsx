'use client';

import React, { useState } from 'react';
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
	Alert
} from '@mui/material';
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
import { Graph, TuringEdge } from '../home/HomeComponent';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebaseConfigs';

interface GraphSidebarProps {
	graph: Graph;
	selectedNodeId?: string | null;
	setSelectedNodeId?: React.Dispatch<React.SetStateAction<string | null>>;
	simulationStatus?: 'uninitialized' | 'idle' | 'running' | 'halted' | 'error';
	onInitSimulation?: (x: number, y: number) => void;
	onPlaySimulation?: () => void;
	onPauseSimulation?: () => void;
	onStepSimulation?: () => void;
	onResetSimulation?: () => void;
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
	onResetSimulation
}: GraphSidebarProps) {
	const [currentView, setCurrentView] = useState<
		'menu' | 'alphabet' | 'vertices' | 'simulation' | 'assistant'
	>('menu');
	const [newAlphabet, setNewAlphabet] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');

	// AI Assistant State
	const [aiPrompt, setAiPrompt] = useState('');
	const [aiLoading, setAiLoading] = useState(false);
	const [aiError, setAiError] = useState('');

	// Edge Creation Form State
	const [edgeReadSymbol, setEdgeReadSymbol] = useState('blank');
	const [edgeWriteSymbol, setEdgeWriteSymbol] = useState('blank');
	const [edgeDirection, setEdgeDirection] = useState<'L' | 'R' | 'S'>('R');
	const [edgeTargetNode, setEdgeTargetNode] = useState<string>('');
	const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);

	// Form State for editing an existing vertex name inline
	const [editingVertexId, setEditingVertexId] = useState<string | null>(null);
	const [editingVertexName, setEditingVertexName] = useState('');

	// Simulation State (Input Values)
	const [simX, setSimX] = useState<string>('5');
	const [simY, setSimY] = useState<string>('0');

	// Fallback to defaults just in case old graphs don't have the array yet
	const defaultAlphabets = ['blank', '1', '*'];
	const displayAlphabets = graph.alphabet || defaultAlphabets;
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
		setEdgeReadSymbol('blank');
		setEdgeWriteSymbol('blank');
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
			await updateDoc(graphRef, { edges: currentEdges });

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

		setAiLoading(true);
		setAiError('');

		try {
			const res = await fetch('/api/generate-graph', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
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
						View or manage transition rules originating from node <b>{selectedNodeId}</b>.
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
										</Box>
									</ListItem>
								))}
							</List>
						</Box>
					)}

					<Divider sx={{ mb: 3 }} />

					<Box
						sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}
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
							<InputLabel id="read-symbol-label">When it reads...</InputLabel>
							<Select
								labelId="read-symbol-label"
								value={edgeReadSymbol}
								label="When it reads..."
								onChange={(e) => setEdgeReadSymbol(e.target.value)}
							>
								{displayAlphabets.map((symbol) => (
									<MenuItem key={symbol} value={symbol}>
										{symbol}
									</MenuItem>
								))}
							</Select>
						</FormControl>

						<FormControl fullWidth size="small">
							<InputLabel id="write-symbol-label">Change it with...</InputLabel>
							<Select
								labelId="write-symbol-label"
								value={edgeWriteSymbol}
								label="Change it with..."
								onChange={(e) => setEdgeWriteSymbol(e.target.value)}
							>
								{displayAlphabets.map((symbol) => (
									<MenuItem key={symbol} value={symbol}>
										{symbol}
									</MenuItem>
								))}
							</Select>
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
			) : currentView === 'menu' ? (
				<>
					<Typography
						variant="overline"
						sx={{
							px: 1,
							mt: 1,
							color: 'text.secondary',
							fontWeight: 800,
							letterSpacing: 1.5,
							mb: 2
						}}
					>
						GRAPH MENU
					</Typography>
					<List sx={{ px: 0 }}>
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
					</List>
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

						<Box
							sx={{
								p: 3,
								border: '1px dashed',
								borderColor: 'divider',
								borderRadius: 2,
								textAlign: 'center',
								bgcolor: 'rgba(0,0,0,0.02)'
							}}
						>
							<Typography variant="subtitle2" color="text.primary" fontWeight={700} sx={{ mb: 1 }}>
								AI Generation Disabled
							</Typography>
							<Typography variant="body2" color="text.secondary">
								We are currently refining the AI model's ability to accurately handle complex
								algorithms like multiplication. Coming soon!
							</Typography>
						</Box>

						{/* 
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
								borderRadius: 2
							}}
						>
							{aiLoading ? <CircularProgress size={24} color="inherit" /> : 'Generate with Gemini'}
						</Button> 
						*/}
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
								Enter the values for X and Y to initialize the tape with unary numbers separated by
								an '*'.
							</Typography>
							<TextField
								fullWidth
								variant="outlined"
								size="small"
								label="X (e.g. 5)"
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
								label="Y (e.g. 0)"
								type="number"
								InputProps={{ inputProps: { min: 0 } }}
								value={simY}
								onChange={(e) => setSimY(e.target.value)}
								sx={{ mb: 3 }}
							/>
							<Button
								variant="contained"
								color="primary"
								fullWidth
								sx={{ fontWeight: 800, py: 1 }}
								onClick={() => {
									if (onInitSimulation) onInitSimulation(Number(simX) || 0, Number(simY) || 0);
								}}
							>
								Initialize Tape
							</Button>
						</Box>
					) : (
						<Box sx={{ px: 1 }}>
							<Box
								sx={{
									p: 2,
									bgcolor:
										simulationStatus === 'error'
											? 'error.50'
											: simulationStatus === 'halted'
												? 'success.50'
												: 'primary.50',
									borderRadius: 2,
									border: '1px solid',
									borderColor:
										simulationStatus === 'error'
											? 'error.200'
											: simulationStatus === 'halted'
												? 'success.200'
												: 'primary.200',
									mb: 3,
									textAlign: 'center'
								}}
							>
								<Typography variant="overline" sx={{ fontWeight: 800 }}>
									Status
								</Typography>
								<Typography
									variant="h6"
									sx={{
										fontWeight: 900,
										color:
											simulationStatus === 'error'
												? 'error.main'
												: simulationStatus === 'halted'
													? 'success.main'
													: 'primary.main'
									}}
								>
									{simulationStatus === 'error' ? 'INFINITE LOOP' : simulationStatus.toUpperCase()}
								</Typography>
							</Box>

							<Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
								{simulationStatus === 'running' ? (
									<Button
										variant="contained"
										color="warning"
										fullWidth
										startIcon={<StopIcon />}
										onClick={onPauseSimulation}
										sx={{ fontWeight: 800 }}
									>
										Pause
									</Button>
								) : (
									<Button
										variant="contained"
										color="primary"
										fullWidth
										startIcon={<PlayArrowIcon />}
										onClick={onPlaySimulation}
										disabled={simulationStatus === 'halted' || simulationStatus === 'error'}
										sx={{ fontWeight: 800 }}
									>
										Play
									</Button>
								)}
								<Button
									variant="outlined"
									color="primary"
									fullWidth
									startIcon={<SkipNextIcon />}
									onClick={onStepSimulation}
									disabled={
										simulationStatus === 'running' ||
										simulationStatus === 'halted' ||
										simulationStatus === 'error'
									}
									sx={{ fontWeight: 800 }}
								>
									Step
								</Button>
							</Box>

							<Button
								variant="text"
								color="error"
								fullWidth
								startIcon={<RefreshIcon />}
								onClick={onResetSimulation}
								sx={{ fontWeight: 800 }}
							>
								Reset Simulation
							</Button>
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
											{!isDefault && (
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
														<Box>
															<IconButton
																size="small"
																color="primary"
																disabled={loading}
																onClick={() => {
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
																onClick={() => handleDeleteVertex(vertex.id)}
															>
																<DeleteIcon fontSize="small" />
															</IconButton>
														</Box>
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
