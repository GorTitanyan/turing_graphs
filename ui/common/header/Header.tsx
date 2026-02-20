'use client';

import React from 'react';
import { AppBar, Toolbar, Typography, Button, Box, useTheme, Avatar } from '@mui/material';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import { useAuth } from '@/context/AuthContext';
import { usePathname } from 'next/navigation';

const Header = () => {
	const { user, logout } = useAuth();
	const theme = useTheme();
	const pathname = usePathname();

	// Don't show header on auth page
	if (pathname === '/auth') return null;

	return (
		<AppBar
			position="sticky"
			elevation={0}
			sx={{
				backgroundColor: 'rgba(255, 255, 255, 0.8)',
				backdropFilter: 'blur(12px)',
				borderBottom: '1px solid',
				borderColor: 'divider',
				color: 'text.primary'
			}}
		>
			<Toolbar sx={{ justifyContent: 'space-between', px: { xs: 2, sm: 4 } }}>
				<Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
					<Box
						sx={{
							width: 32,
							height: 32,
							borderRadius: 2,
							background: 'linear-gradient(135deg, #4f46e5 0%, #a855f7 100%)',
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							boxShadow: '0 4px 6px -1px rgba(99, 102, 241, 0.4)'
						}}
					>
						<Typography variant="subtitle2" fontWeight={800} color="white">
							TG
						</Typography>
					</Box>
					<Typography
						variant="h6"
						component="div"
						fontWeight={800}
						sx={{
							background: 'linear-gradient(to right, #1e293b, #475569)',
							WebkitBackgroundClip: 'text',
							WebkitTextFillColor: 'transparent',
							letterSpacing: '-0.02em'
						}}
					>
						Turing Graphs
					</Typography>
				</Box>

				{user && (
					<Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
						<Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 1.5 }}>
							<Typography variant="body2" fontWeight={600} color="text.secondary">
								{user.email}
							</Typography>
							<Avatar
								src={user.photoURL || undefined}
								alt={user.email || 'User'}
								sx={{
									width: 32,
									height: 32,
									bgcolor: theme.palette.primary.main,
									fontSize: '0.875rem',
									fontWeight: 600
								}}
							>
								{user.email?.charAt(0).toUpperCase()}
							</Avatar>
						</Box>
						<Button
							variant="outlined"
							color="inherit"
							onClick={logout}
							startIcon={<LogoutOutlinedIcon fontSize="small" />}
							sx={{
								textTransform: 'none',
								fontWeight: 600,
								borderRadius: 2,
								borderColor: 'divider',
								color: 'text.secondary',
								'&:hover': {
									backgroundColor: 'error.50',
									color: 'error.main',
									borderColor: 'error.light'
								}
							}}
						>
							Logout
						</Button>
					</Box>
				)}
			</Toolbar>
		</AppBar>
	);
};

export default Header;
