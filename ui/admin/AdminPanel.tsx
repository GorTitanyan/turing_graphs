'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
	Box,
	Typography,
	Paper,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Avatar,
	Chip,
	IconButton,
	Button,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	FormControl,
	InputLabel,
	Select,
	MenuItem,
	CircularProgress,
	Alert,
	Grid,
	Card,
	CardActionArea,
	CardContent,
	CardMedia,
	Tooltip
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import VisibilityIcon from '@mui/icons-material/Visibility';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import PublicIcon from '@mui/icons-material/Public';
import LockIcon from '@mui/icons-material/Lock';
import GroupIcon from '@mui/icons-material/Group';
import {
	collection,
	query,
	getDocs,
	onSnapshot,
	doc,
	updateDoc,
	where,
	orderBy
} from 'firebase/firestore';
import { db } from '../../firebaseConfigs';
import { useRouter } from 'next/navigation';
import { Graph } from '../home/HomeComponent';

interface UserProfile {
	id: string;
	email: string;
	role: 'user' | 'friend' | 'admin';
	createdAt: any;
}

const AdminPanel = () => {
	const { user, userData } = useAuth();
	const router = useRouter();
	const [users, setUsers] = useState<UserProfile[]>([]);
	const [graphs, setGraphs] = useState<Graph[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');

	// User edit dialog state
	const [editUser, setEditUser] = useState<UserProfile | null>(null);
	const [newRole, setNewRole] = useState<'user' | 'friend' | 'admin'>('user');
	const [updating, setUpdating] = useState(false);

	// User graphs dialog state
	const [selectedUserGraphs, setSelectedUserGraphs] = useState<Graph[]>([]);
	const [viewGraphsUser, setViewGraphsUser] = useState<UserProfile | null>(null);
	const [graphsLoading, setGraphsLoading] = useState(false);

	const isAdmin = userData?.role === 'admin';

	useEffect(() => {
		if (!isAdmin && !loading) {
			router.push('/');
			return;
		}

		if (isAdmin) {
			// Fetch all users
			const usersQuery = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
			const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
				const fetchedUsers: UserProfile[] = [];
				snapshot.forEach((doc) => {
					fetchedUsers.push({ id: doc.id, ...doc.data() } as UserProfile);
				});
				setUsers(fetchedUsers);
				setLoading(false);
			});

			return () => unsubscribeUsers();
		}
	}, [isAdmin, loading, router]);

	const handleEditRole = (targetUser: UserProfile) => {
		setEditUser(targetUser);
		setNewRole(targetUser.role);
	};

	const saveRole = async () => {
		if (!editUser) return;
		setUpdating(true);
		try {
			await updateDoc(doc(db, 'users', editUser.id), {
				role: newRole
			});
			setEditUser(null);
		} catch (err: any) {
			setError('Failed to update user role: ' + err.message);
		} finally {
			setUpdating(false);
		}
	};

	const handleViewGraphs = async (targetUser: UserProfile) => {
		setViewGraphsUser(targetUser);
		setGraphsLoading(true);
		try {
			const q = query(collection(db, 'graphs'), where('user_id', '==', targetUser.id));
			const snapshot = await getDocs(q);
			const fetchedGraphs: Graph[] = [];
			snapshot.forEach((doc) => {
				fetchedGraphs.push({ _id: doc.id, ...doc.data() } as Graph);
			});
			setSelectedUserGraphs(fetchedGraphs);
		} catch (err: any) {
			setError('Failed to fetch user graphs: ' + err.message);
		} finally {
			setGraphsLoading(false);
		}
	};

	if (loading) {
		return (
			<Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}>
				<CircularProgress />
			</Box>
		);
	}

	if (!isAdmin) return null;

	return (
		<Box sx={{ p: { xs: 2, sm: 4 }, bgcolor: '#f8fafc', minHeight: '100vh' }}>
			<Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
				<AdminPanelSettingsIcon color="primary" sx={{ fontSize: 40 }} />
				<Box>
					<Typography variant="h4" fontWeight={900} sx={{ letterSpacing: '-0.02em' }}>
						Admin Dashboard
					</Typography>
					<Typography variant="body1" color="text.secondary" fontWeight={500}>
						Manage users, roles, and community content.
					</Typography>
				</Box>
			</Box>

			{error && (
				<Alert severity="error" sx={{ mb: 4, borderRadius: 2 }}>
					{error}
				</Alert>
			)}

			<Paper
				sx={{ borderRadius: 4, overflow: 'hidden', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
			>
				{/* Mobile View: Cards */}
				<Box sx={{ display: { xs: 'block', sm: 'none' }, p: 2 }}>
					{users.map((u) => (
						<Box
							key={u.id}
							sx={{
								mb: 2,
								p: 2,
								borderRadius: 3,
								bgcolor: 'white',
								border: '1px solid',
								borderColor: 'silver',
								boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05)'
							}}
						>
							<Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
								<Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0 }}>
									<Avatar
										sx={{
											width: 32,
											height: 32,
											bgcolor: 'primary.main',
											fontSize: '0.875rem'
										}}
									>
										{u.email.charAt(0).toUpperCase()}
									</Avatar>
									<Typography
										variant="subtitle2"
										fontWeight={700}
										sx={{
											wordBreak: 'break-all',
											overflow: 'hidden',
											textOverflow: 'ellipsis'
										}}
									>
										{u.email}
									</Typography>
								</Box>
								<Chip
									label={u.role?.toUpperCase() || 'USER'}
									size="small"
									color={u.role === 'admin' ? 'secondary' : u.role === 'friend' ? 'info' : 'default'}
									sx={{ fontWeight: 800, fontSize: '0.65rem', ml: 1 }}
								/>
							</Box>
							<Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
								<Typography variant="caption" color="text.secondary">
									{u.createdAt?.toDate ? u.createdAt.toDate().toLocaleDateString() : 'Unknown'}
								</Typography>
								<Box sx={{ display: 'flex', gap: 0.5 }}>
									<Tooltip title="View User Graphs">
										<IconButton size="small" color="primary" onClick={() => handleViewGraphs(u)}>
											<VisibilityIcon fontSize="small" />
										</IconButton>
									</Tooltip>
									<Tooltip title="Edit Role">
										<IconButton size="small" onClick={() => handleEditRole(u)}>
											<EditIcon fontSize="small" />
										</IconButton>
									</Tooltip>
								</Box>
							</Box>
						</Box>
					))}
				</Box>

				{/* Desktop View: Table */}
				<TableContainer sx={{ display: { xs: 'none', sm: 'block' } }}>
					<Table>
						<TableHead sx={{ bgcolor: 'rgba(0,0,0,0.02)' }}>
							<TableRow>
								<TableCell sx={{ fontWeight: 800 }}>User</TableCell>
								<TableCell sx={{ fontWeight: 800 }}>Role</TableCell>
								<TableCell sx={{ fontWeight: 800 }}>Joined</TableCell>
								<TableCell sx={{ fontWeight: 800, textAlign: 'right' }}>Actions</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{users.map((u) => (
								<TableRow key={u.id} hover>
									<TableCell>
										<Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
											<Avatar
												sx={{
													width: 32,
													height: 32,
													bgcolor: 'primary.main',
													fontSize: '0.875rem'
												}}
											>
												{u.email.charAt(0).toUpperCase()}
											</Avatar>
											<Typography variant="body2" fontWeight={600}>
												{u.email}
											</Typography>
										</Box>
									</TableCell>
									<TableCell>
										<Chip
											label={u.role?.toUpperCase() || 'USER'}
											size="small"
											color={
												u.role === 'admin' ? 'secondary' : u.role === 'friend' ? 'info' : 'default'
											}
											sx={{ fontWeight: 800, fontSize: '0.65rem' }}
										/>
									</TableCell>
									<TableCell>
										<Typography variant="caption" color="text.secondary">
											{u.createdAt?.toDate ? u.createdAt.toDate().toLocaleDateString() : 'Unknown'}
										</Typography>
									</TableCell>
									<TableCell sx={{ textAlign: 'right' }}>
										<Tooltip title="View User Graphs">
											<IconButton size="small" color="primary" onClick={() => handleViewGraphs(u)}>
												<VisibilityIcon fontSize="small" />
											</IconButton>
										</Tooltip>
										<Tooltip title="Edit Role">
											<IconButton size="small" onClick={() => handleEditRole(u)}>
												<EditIcon fontSize="small" />
											</IconButton>
										</Tooltip>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</TableContainer>
			</Paper>

			{/* Edit Role Dialog */}
			<Dialog
				open={!!editUser}
				onClose={() => setEditUser(null)}
				PaperProps={{ sx: { borderRadius: 3, p: 1 } }}
			>
				<DialogTitle sx={{ fontWeight: 800 }}>Change User Role</DialogTitle>
				<DialogContent>
					<Typography variant="body2" sx={{ mb: 3, color: 'text.secondary' }}>
						Update access level for <strong>{editUser?.email}</strong>.
					</Typography>
					<FormControl fullWidth>
						<InputLabel>Role</InputLabel>
						<Select
							value={newRole}
							label="Role"
							onChange={(e) => setNewRole(e.target.value as any)}
						>
							<MenuItem value="user">User (Standard)</MenuItem>
							<MenuItem value="friend">Friend (Can see restricted graphs)</MenuItem>
							<MenuItem value="admin">Admin (Full Control)</MenuItem>
						</Select>
					</FormControl>
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button onClick={() => setEditUser(null)} color="inherit" sx={{ fontWeight: 600 }}>
						Cancel
					</Button>
					<Button
						onClick={saveRole}
						variant="contained"
						disabled={updating}
						sx={{ fontWeight: 700, borderRadius: 2 }}
					>
						{updating ? <CircularProgress size={20} /> : 'Save Changes'}
					</Button>
				</DialogActions>
			</Dialog>

			{/* View User Graphs Dialog */}
			<Dialog
				open={!!viewGraphsUser}
				onClose={() => setViewGraphsUser(null)}
				fullWidth
				maxWidth="md"
				PaperProps={{ sx: { borderRadius: 4, bgcolor: '#f8fafc' } }}
			>
				<DialogTitle sx={{ fontWeight: 900, borderBottom: '1px solid', borderColor: 'divider' }}>
					Graphs by {viewGraphsUser?.email}
				</DialogTitle>
				<DialogContent sx={{ p: 3 }}>
					{graphsLoading ? (
						<Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
							<CircularProgress />
						</Box>
					) : selectedUserGraphs.length === 0 ? (
						<Box sx={{ p: 4, textAlign: 'center' }}>
							<Typography variant="body1" color="text.secondary">
								This user has no graphs.
							</Typography>
						</Box>
					) : (
						<Grid container spacing={3}>
							{selectedUserGraphs.map((g) => (
								<Grid size={{ xs: 12, sm: 6, md: 4 }} key={g._id}>
									<Card sx={{ borderRadius: 3, height: '100%' }}>
										<CardActionArea
											onClick={() => {
												setViewGraphsUser(null);
												router.push(`/graph/${g._id}`);
											}}
										>
											<CardMedia
												sx={{
													height: 120,
													background: 'linear-gradient(135deg, #e0e7ff 0%, #fae8ff 100%)',
													display: 'flex',
													alignItems: 'center',
													justifyContent: 'center'
												}}
											>
												<Box sx={{ opacity: 0.5 }}>
													{g.visibility === 'public' ? (
														<PublicIcon />
													) : g.visibility === 'friends' ? (
														<GroupIcon />
													) : (
														<LockIcon />
													)}
												</Box>
											</CardMedia>
											<CardContent sx={{ p: 2 }}>
												<Typography variant="subtitle1" fontWeight={700} noWrap>
													{g.name}
												</Typography>
												<Chip
													label={
														g.visibility?.toUpperCase() || (g.is_public ? 'PUBLIC' : 'PRIVATE')
													}
													size="small"
													variant="outlined"
													sx={{ mt: 1, fontSize: '0.6rem', fontWeight: 700 }}
												/>
											</CardContent>
										</CardActionArea>
									</Card>
								</Grid>
							))}
						</Grid>
					)}
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button
						onClick={() => setViewGraphsUser(null)}
						variant="outlined"
						sx={{ fontWeight: 600, borderRadius: 2 }}
					>
						Close
					</Button>
				</DialogActions>
			</Dialog>
		</Box>
	);
};

export default AdminPanel;
