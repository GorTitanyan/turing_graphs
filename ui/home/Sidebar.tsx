'use client';

import React, { useState } from 'react';
import {
	Box,
	Button,
	Typography,
	List,
	ListItem,
	ListItemButton,
	ListItemIcon,
	ListItemText,
	CircularProgress,
	useTheme
} from '@mui/material';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import CreateGraphDialog from './CreateGraphDialog';
import { Graph } from './HomeComponent';
import { useRouter, usePathname } from 'next/navigation';

interface SidebarProps {
	graphs?: Graph[];
	loading?: boolean;
}

export default function Sidebar({ graphs = [], loading = false }: SidebarProps) {
	const theme = useTheme();
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const router = useRouter();
	const pathname = usePathname();

	return (
		<>
			<Box
				sx={{
					width: { xs: '100%', sm: 280 },
					flexShrink: 0,
					borderRight: { sm: '1px solid' },
					borderBottom: { xs: '1px solid', sm: 'none' },
					borderColor: 'divider',
					bgcolor: 'rgba(255, 255, 255, 0.6)',
					backdropFilter: 'blur(12px)',
					display: 'flex',
					flexDirection: 'column',
					height: { sm: 'calc(100vh - 65px)' }, // Approximate height minus header
					p: 2
				}}
			>
				<Button
					variant="contained"
					fullWidth
					startIcon={<AddCircleOutlineIcon />}
					onClick={() => setIsDialogOpen(true)}
					sx={{
						py: 1.5,
						mb: 3,
						borderRadius: 3,
						textTransform: 'none',
						fontSize: '1rem',
						fontWeight: 600,
						background: 'linear-gradient(to right, #4f46e5, #4338ca)',
						boxShadow: '0 4px 6px -1px rgba(99, 102, 241, 0.4)',
						'&:hover': {
							background: 'linear-gradient(to right, #6366f1, #4f46e5)'
						}
					}}
				>
					Create New Graph
				</Button>

				<Typography
					variant="overline"
					sx={{
						px: 1,
						color: 'text.secondary',
						fontWeight: 700,
						letterSpacing: 1,
						mb: 1
					}}
				>
					Your Graphs
				</Typography>

				<Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
					{loading ? (
						<Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
							<CircularProgress size={24} />
						</Box>
					) : graphs.length === 0 ? (
						<Typography
							variant="body2"
							color="text.secondary"
							sx={{ px: 1, pt: 1, fontStyle: 'italic' }}
						>
							No graphs found.
						</Typography>
					) : (
						<List sx={{ px: 0 }}>
							{graphs.map((graph) => {
								const isSelected = pathname === `/graph/${graph._id}`;
								return (
									<ListItem disablePadding sx={{ mb: 1 }} key={graph._id}>
										<ListItemButton
											selected={isSelected}
											onClick={() => router.push(`/graph/${graph._id}`)}
											sx={{
												borderRadius: 2,
												'&.Mui-selected': {
													bgcolor: 'primary.50',
													color: 'primary.main',
													'& .MuiListItemIcon-root': { color: 'primary.main' }
												},
												'&:hover': { bgcolor: 'primary.50' }
											}}
										>
											<ListItemIcon sx={{ minWidth: 40 }}>
												<AssessmentOutlinedIcon fontSize="small" />
											</ListItemIcon>
											<ListItemText
												primary={graph.name}
												primaryTypographyProps={{ variant: 'body2', fontWeight: 600, noWrap: true }}
											/>
										</ListItemButton>
									</ListItem>
								);
							})}
						</List>
					)}
				</Box>
			</Box>

			<CreateGraphDialog open={isDialogOpen} onClose={() => setIsDialogOpen(false)} />
		</>
	);
}
