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
	Tooltip,
	Chip
} from '@mui/material';
import PublicIcon from '@mui/icons-material/Public';
import { collection, query, where, onSnapshot, or } from 'firebase/firestore';
import { db } from '../../firebaseConfigs';
import { useRouter } from 'next/navigation';
import { Graph } from './HomeComponent';

const PublicGraphsComponent = () => {
	const { user, userData } = useAuth();
	const router = useRouter();
	const [graphs, setGraphs] = useState<Graph[]>([]);
	const [loading, setLoading] = useState(true);
	const [navigatingGraphId, setNavigatingGraphId] = useState<string | null>(null);

	useEffect(() => {
		// Base public conditions
		const publicConditions = [where('visibility', '==', 'public'), where('is_public', '==', true)];

		// If user is friend or admin, they can also see 'friends' visibility graphs
		const canSeeFriends = userData?.role === 'friend' || userData?.role === 'admin';

		const conditions = canSeeFriends
			? or(...publicConditions, where('visibility', '==', 'friends'))
			: or(...publicConditions);

		const q = query(collection(db, 'graphs'), conditions);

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
				console.error('Error fetching public graphs:', error);
				setLoading(false);
			}
		);

		return () => unsubscribe();
	}, [user, userData]);

	return (
		<Box
			sx={{
				minHeight: 'calc(100vh - 65px)',
				bgcolor: '#f8fafc',
				p: { xs: 2, sm: 4 }
			}}
		>
			<Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
				<PublicIcon color="primary" sx={{ fontSize: 32 }} />
				<Box>
					<Typography
						variant="h4"
						fontWeight={900}
						sx={{ letterSpacing: '-0.02em', color: 'text.primary' }}
					>
						Public Gallery
					</Typography>
					<Typography variant="body1" color="text.secondary" fontWeight={500}>
						Discover and simulate machines shared by the community.
					</Typography>
				</Box>
			</Box>

			{loading ? (
				<Box
					sx={{
						display: 'flex',
						justifyContent: 'center',
						alignItems: 'center',
						height: '50vh'
					}}
				>
					<CircularProgress />
				</Box>
			) : graphs.length === 0 ? (
				<Box
					sx={{
						width: '100%',
						height: '50vh',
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
						No public graphs yet. Be the first to share one!
					</Typography>
				</Box>
			) : (
				<Grid container spacing={4}>
					{graphs.map((graph) => {
						const isAuthor = user && graph.user_id === user.uid;

						return (
							<Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={graph._id}>
								<Card
									sx={{
										position: 'relative',
										borderRadius: 4,
										boxShadow: '0 10px 15px -3px rgba(0,0,0,0.05)',
										transition: 'transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out',
										'&:hover': {
											transform: 'translateY(-4px)',
											boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)'
										}
									}}
								>
									{isAuthor && (
										<Tooltip title="This is your graph">
											<Chip
												label="Your Graph"
												size="small"
												color="primary"
												variant="filled"
												sx={{
													position: 'absolute',
													top: 12,
													left: 12,
													zIndex: 2,
													fontWeight: 700,
													fontSize: '0.65rem'
												}}
											/>
										</Tooltip>
									)}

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
												background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
												display: 'flex',
												alignItems: 'center',
												justifyContent: 'center',
												borderBottom: '1px solid',
												borderColor: 'divider'
											}}
										>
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
														boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
														display: 'flex',
														justifyContent: 'center',
														alignItems: 'center'
													}}
												>
													<PublicIcon sx={{ color: 'primary.light', opacity: 0.5 }} />
												</Box>
											)}
										</CardMedia>
										<CardContent sx={{ p: 2.5 }}>
											<Typography
												variant="h6"
												fontWeight={700}
												noWrap
												sx={{ mb: 0.5, color: 'text.primary' }}
											>
												{graph.name}
											</Typography>
											<Typography
												variant="caption"
												color="text.secondary"
												fontWeight={600}
												sx={{ display: 'block' }}
											>
												Shared by a community member
											</Typography>
											<Typography variant="caption" color="text.secondary" fontWeight={500}>
												{new Date(graph.createdAt).toLocaleDateString()}
											</Typography>
										</CardContent>
									</CardActionArea>
								</Card>
							</Grid>
						);
					})}
				</Grid>
			)}
		</Box>
	);
};

export default PublicGraphsComponent;
