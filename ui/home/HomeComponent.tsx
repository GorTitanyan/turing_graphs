'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
	Box,
	Typography,
	Card,
	CardMedia,
	CardContent,
	CardActionArea,
	CircularProgress,
	Grid,
	IconButton,
	Tooltip,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogContentText,
	DialogActions,
	TextField,
	Button
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PublicIcon from '@mui/icons-material/Public';
import Sidebar from './Sidebar';
import {
	collection,
	query,
	where,
	onSnapshot,
	doc,
	deleteDoc,
	updateDoc
} from 'firebase/firestore';
import { db } from '../../firebaseConfigs';
import { useRouter } from 'next/navigation';

export interface TuringVertex {
	id: string; // e.g. 'q0', 'q1'
	position: { x: number; y: number };
}

export interface TuringEdge {
	id: string;
	source: string; // source vertex id
	target: string; // target vertex id
	readSymbol: string;
	writeSymbol: string;
	direction: 'L' | 'R' | 'S';
}

export interface TestCase {
	id: string;
	x: string;
	y: string;
	z: string;
}

export interface Graph {
	_id: string;
	name: string;
	user_id: string;
	alphabet: string[];
	vertices: TuringVertex[];
	edges: TuringEdge[];
	createdAt: string;
	is_public?: boolean; // Deprecated
	visibility?: 'private' | 'friends' | 'public';
	testCases?: TestCase[];
}

const HomeComponent = () => {
	const { user } = useAuth();
	const router = useRouter();
	const [graphs, setGraphs] = useState<Graph[]>([]);
	const [loading, setLoading] = useState(true);
	const [navigatingGraphId, setNavigatingGraphId] = useState<string | null>(null);

	// Dialog States
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [graphToDelete, setGraphToDelete] = useState<{ id: string; name: string } | null>(null);

	const [editDialogOpen, setEditDialogOpen] = useState(false);
	const [graphToEdit, setGraphToEdit] = useState<{ id: string; name: string } | null>(null);
	const [editGraphName, setEditGraphName] = useState('');

	useEffect(() => {
		if (!user) {
			setLoading(false);
			return;
		}

		const q = query(collection(db, 'graphs'), where('user_id', '==', user.uid));

		// Read real-time updates
		const unsubscribe = onSnapshot(
			q,
			(snapshot) => {
				const fetchedGraphs: Graph[] = [];
				snapshot.forEach((doc) => {
					fetchedGraphs.push(doc.data() as Graph);
				});

				// Sort by newest first
				fetchedGraphs.sort(
					(a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
				);

				setGraphs(fetchedGraphs);
				setLoading(false);
			},
			(error) => {
				console.error('Error fetching graphs:', error);
				setLoading(false);
			}
		);

		return () => unsubscribe();
	}, [user]);

	const handleDeleteGraph = (e: React.MouseEvent, graphId: string, graphName: string) => {
		e.stopPropagation(); // Prevent card navigation
		setGraphToDelete({ id: graphId, name: graphName });
		setDeleteDialogOpen(true);
	};

	const confirmDeleteGraph = async () => {
		if (!graphToDelete) return;
		setDeleteDialogOpen(false);
		setLoading(true);
		try {
			await deleteDoc(doc(db, 'graphs', graphToDelete.id));
			setGraphToDelete(null);
		} catch (error) {
			console.error('Error deleting graph:', error);
			alert('Failed to delete graph.');
		} finally {
			setLoading(false);
		}
	};

	const handleEditGraph = (e: React.MouseEvent, graphId: string, oldName: string) => {
		e.stopPropagation(); // Prevent card navigation
		setGraphToEdit({ id: graphId, name: oldName });
		setEditGraphName(oldName);
		setEditDialogOpen(true);
	};

	const confirmEditGraph = async () => {
		if (!graphToEdit || !editGraphName.trim() || editGraphName.trim() === graphToEdit.name) {
			setEditDialogOpen(false);
			return;
		}

		setEditDialogOpen(false);
		setLoading(true);
		try {
			await updateDoc(doc(db, 'graphs', graphToEdit.id), {
				name: editGraphName.trim()
			});
			setGraphToEdit(null);
			setEditGraphName('');
		} catch (error) {
			console.error('Error renaming graph:', error);
			alert('Failed to rename graph.');
		} finally {
			setLoading(false);
		}
	};

	return (
		<Box
			sx={{
				display: 'flex',
				flexDirection: { xs: 'column', sm: 'row' },
				minHeight: 'calc(100vh - 65px)',
				bgcolor: '#f8fafc'
			}}
		>
			<Sidebar graphs={graphs} loading={loading} />

			<Box component="main" sx={{ flexGrow: 1, p: { xs: 2, sm: 4 } }}>
				{loading ? (
					<Box
						sx={{
							display: 'flex',
							justifyContent: 'center',
							alignItems: 'center',
							height: '100%',
							minHeight: 400
						}}
					>
						<CircularProgress />
					</Box>
				) : graphs.length === 0 ? (
					<Box
						sx={{
							width: '100%',
							height: '100%',
							minHeight: 400,
							border: '2px dashed',
							borderColor: 'divider',
							borderRadius: 4,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							bgcolor: 'rgba(255, 255, 255, 0.5)'
						}}
					>
						<Typography variant="body1" color="text.secondary" fontWeight={500}>
							You have no graphs yet. Create one from the sidebar!
						</Typography>
					</Box>
				) : (
					<Grid container spacing={4}>
						{graphs.map((graph) => (
							<Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={graph._id}>
								<Card
									sx={{
										position: 'relative', // Need this so the action buttons can overlap
										borderRadius: 4,
										boxShadow: '0 10px 15px -3px rgba(0,0,0,0.05)',
										transition: 'transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out',
										'&:hover': {
											transform: 'translateY(-4px)',
											boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)'
										}
									}}
								>
									{/* Edit/Delete Actions Overlay */}
									<Box
										sx={{
											position: 'absolute',
											top: 8,
											right: 8,
											display: 'flex',
											gap: 0.5,
											zIndex: 2
										}}
									>
										<Tooltip title="Rename Graph">
											<IconButton
												size="small"
												onClick={(e) => handleEditGraph(e, graph._id, graph.name)}
												sx={{
													bgcolor: 'rgba(255,255,255,0.7)',
													backdropFilter: 'blur(4px)',
													'&:hover': { bgcolor: 'white' }
												}}
												disabled={navigatingGraphId === graph._id}
											>
												<EditIcon fontSize="small" color="primary" />
											</IconButton>
										</Tooltip>
										<Tooltip title="Delete Graph">
											<IconButton
												size="small"
												onClick={(e) => handleDeleteGraph(e, graph._id, graph.name)}
												sx={{
													bgcolor: 'rgba(255,255,255,0.7)',
													backdropFilter: 'blur(4px)',
													'&:hover': { bgcolor: 'white' }
												}}
												disabled={navigatingGraphId === graph._id}
											>
												<DeleteIcon fontSize="small" color="error" />
											</IconButton>
										</Tooltip>
									</Box>

									<CardActionArea
										onClick={() => {
											setNavigatingGraphId(graph._id);
											router.push(`/graph/${graph._id}`);
										}}
										disabled={navigatingGraphId === graph._id}
									>
										<CardMedia
											component="div"
											sx={{
												height: 160,
												background: 'linear-gradient(135deg, #e0e7ff 0%, #fae8ff 100%)',
												display: 'flex',
												alignItems: 'center',
												justifyContent: 'center',
												borderBottom: '1px solid',
												borderColor: 'divider'
											}}
										>
											{/* Placeholder graphic for the graph */}
											{navigatingGraphId === graph._id ? (
												<Box
													sx={{
														width: 60,
														height: 60,
														borderRadius: '50%',
														bgcolor: 'white',
														opacity: 0.9,
														boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
														display: 'flex',
														justifyContent: 'center',
														alignItems: 'center'
													}}
												>
													<CircularProgress size={28} thickness={5} />
												</Box>
											) : (
												<Box
													sx={{
														width: 60,
														height: 60,
														borderRadius: '50%',
														bgcolor: 'white',
														opacity: 0.6,
														boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
													}}
												/>
											)}
										</CardMedia>
										<CardContent sx={{ p: 2.5 }}>
											<Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
												<Typography
													variant="h6"
													fontWeight={700}
													noWrap
													sx={{ color: 'text.primary', flexGrow: 1 }}
												>
													{graph.name}
												</Typography>
												{graph.visibility === 'public' ||
												(graph.visibility === undefined && graph.is_public) ? (
													<Tooltip title="Public Graph (Anyone can view)">
														<PublicIcon
															sx={{ fontSize: 16, color: 'success.main', opacity: 0.8 }}
														/>
													</Tooltip>
												) : graph.visibility === 'friends' ? (
													<Tooltip title="Friends Only">
														<PublicIcon
															sx={{ fontSize: 16, color: 'primary.main', opacity: 0.8 }}
														/>
													</Tooltip>
												) : null}
											</Box>
											<Typography variant="caption" color="text.secondary" fontWeight={600}>
												Created {new Date(graph.createdAt).toLocaleDateString()}
											</Typography>
										</CardContent>
									</CardActionArea>
								</Card>
							</Grid>
						))}
					</Grid>
				)}
			</Box>

			{/* Custom MUI Dialog for Deleting Graph */}
			<Dialog
				open={deleteDialogOpen}
				onClose={() => setDeleteDialogOpen(false)}
				PaperProps={{ sx: { borderRadius: 3, p: 1 } }}
			>
				<DialogTitle sx={{ fontWeight: 800 }}>Delete Graph</DialogTitle>
				<DialogContent>
					<DialogContentText>
						Are you sure you want to delete the graph <b>"{graphToDelete?.name}"</b>? This action
						cannot be undone.
					</DialogContentText>
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button
						onClick={() => setDeleteDialogOpen(false)}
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

			{/* Custom MUI Dialog for Renaming Graph */}
			<Dialog
				open={editDialogOpen}
				onClose={() => setEditDialogOpen(false)}
				PaperProps={{ sx: { borderRadius: 3, p: 1, minWidth: { xs: 300, sm: 400 } } }}
			>
				<DialogTitle sx={{ fontWeight: 800 }}>Rename Graph</DialogTitle>
				<DialogContent>
					<DialogContentText sx={{ mb: 2 }}>
						Provide a new name for your Turing Machine graph.
					</DialogContentText>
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
								confirmEditGraph();
							}
						}}
					/>
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button onClick={() => setEditDialogOpen(false)} color="inherit" sx={{ fontWeight: 600 }}>
						Cancel
					</Button>
					<Button
						onClick={confirmEditGraph}
						color="primary"
						variant="contained"
						sx={{ fontWeight: 700, borderRadius: 2 }}
						disabled={!editGraphName.trim() || editGraphName.trim() === graphToEdit?.name}
					>
						Save Changes
					</Button>
				</DialogActions>
			</Dialog>
		</Box>
	);
};

export default HomeComponent;
