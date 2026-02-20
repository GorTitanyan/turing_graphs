'use client';

import React, { useState } from 'react';
import {
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Button,
	TextField,
	Typography,
	CircularProgress
} from '@mui/material';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../firebaseConfigs';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';

interface CreateGraphDialogProps {
	open: boolean;
	onClose: () => void;
}

export default function CreateGraphDialog({ open, onClose }: CreateGraphDialogProps) {
	const { user } = useAuth();
	const router = useRouter();
	const [name, setName] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');

	const handleClose = () => {
		if (loading) return;
		setName('');
		setError('');
		onClose();
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!name.trim()) {
			setError('Graph name is required');
			return;
		}
		if (!user) {
			setError('You must be logged in to create a graph');
			return;
		}

		setLoading(true);
		setError('');

		try {
			const graphId = crypto.randomUUID();
			const newGraph = {
				_id: graphId,
				name: name.trim(),
				user_id: user.uid,
				alphabet: ['blank', '1', '*'],
				vertices: [],
				edges: [],
				createdAt: new Date().toISOString() // Good practice to have a timestamp
			};

			// Create the document in the 'graphs' collection
			await setDoc(doc(db, 'graphs', graphId), newGraph);

			handleClose();
			router.push(`/graph/${graphId}`);
		} catch (err: any) {
			console.error(err);
			setError(err.message || 'Failed to create graph');
		} finally {
			setLoading(false);
		}
	};

	return (
		<Dialog
			open={open}
			onClose={handleClose}
			PaperProps={{
				sx: {
					borderRadius: 3,
					p: 1,
					minWidth: { xs: 300, sm: 400 }
				}
			}}
		>
			<form onSubmit={handleSubmit}>
				<DialogTitle sx={{ pb: 1, fontWeight: 800, fontSize: '1.25rem' }}>
					Create New Graph
				</DialogTitle>
				<DialogContent sx={{ pb: 2 }}>
					<Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
						Give your new graph a descriptive name to get started.
					</Typography>

					<TextField
						autoFocus
						fullWidth
						label="Graph Name"
						variant="outlined"
						value={name}
						onChange={(e) => setName(e.target.value)}
						disabled={loading}
						error={!!error}
						helperText={error}
						InputProps={{
							sx: { borderRadius: 2 }
						}}
					/>
				</DialogContent>
				<DialogActions sx={{ px: 3, pb: 2 }}>
					<Button
						onClick={handleClose}
						color="inherit"
						disabled={loading}
						sx={{ fontWeight: 600, textTransform: 'none', borderRadius: 2 }}
					>
						Cancel
					</Button>
					<Button
						type="submit"
						variant="contained"
						disabled={loading}
						sx={{
							fontWeight: 600,
							textTransform: 'none',
							borderRadius: 2,
							px: 3,
							background: 'linear-gradient(to right, #4f46e5, #4338ca)',
							'&:hover': {
								background: 'linear-gradient(to right, #6366f1, #4f46e5)'
							}
						}}
					>
						{loading ? <CircularProgress size={24} color="inherit" /> : 'Create Graph'}
					</Button>
				</DialogActions>
			</form>
		</Dialog>
	);
}
