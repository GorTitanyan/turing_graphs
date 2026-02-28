'use client';

import React from 'react';
import { AppBar, Toolbar, Typography, Button, Box, useTheme, Avatar } from '@mui/material';
import Image from 'next/image';
import Link from 'next/link';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import { useAuth } from '@/context/AuthContext';
import { usePathname } from 'next/navigation';

const Header = () => {
	const { user, userData, logout } = useAuth();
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
			<Toolbar sx={{ justifyContent: 'space-between', px: { xs: 1, sm: 4 } }}>
				<Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 4 } }}>
					<Link href="/" style={{ textDecoration: 'none' }}>
						<Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer' }}>
							<Box
								sx={{
									width: 48,
									height: 48,
									borderRadius: 2,
									display: 'flex',
									alignItems: 'center',
									justifyContent: 'center',
									overflow: 'hidden',
									position: 'relative'
								}}
							>
								<Image
									src="/logo.png"
									alt="Turing Graphs Logo"
									fill
									style={{ objectFit: 'contain' }}
								/>
							</Box>
							<Typography
								variant="h6"
								component="div"
								fontWeight={800}
								sx={{
									background: 'linear-gradient(to right, #1e293b, #475569)',
									WebkitBackgroundClip: 'text',
									WebkitTextFillColor: 'transparent',
									letterSpacing: '-0.02em',
									display: { xs: 'none', md: 'block' }
								}}
							>
								Turing Graphs
							</Typography>
						</Box>
					</Link>
					<Box sx={{ display: 'flex', gap: { xs: 0.5, sm: 1 } }}>
						<Link href="/" style={{ textDecoration: 'none' }}>
							<Button
								size="small"
								sx={{
									minWidth: { xs: 'auto', sm: 64 },
									px: { xs: 1, sm: 2 },
									color: pathname === '/' ? 'primary.main' : 'text.secondary',
									fontWeight: 700,
									textTransform: 'none',
									bgcolor: pathname === '/' ? 'primary.50' : 'transparent',
									'&:hover': { bgcolor: 'primary.50' }
								}}
							>
								My Graphs
							</Button>
						</Link>
						<Link href="/graphs" style={{ textDecoration: 'none' }}>
							<Button
								size="small"
								sx={{
									minWidth: { xs: 'auto', sm: 64 },
									px: { xs: 1, sm: 2 },
									color: pathname === '/graphs' ? 'primary.main' : 'text.secondary',
									fontWeight: 700,
									textTransform: 'none',
									bgcolor: pathname === '/graphs' ? 'primary.50' : 'transparent',
									'&:hover': { bgcolor: 'primary.50' }
								}}
							>
								Public Gallery
							</Button>
						</Link>
						{userData?.role === 'admin' && (
							<Link href="/admin" style={{ textDecoration: 'none' }}>
								<Button
									size="small"
									sx={{
										minWidth: { xs: 'auto', sm: 64 },
										px: { xs: 1, sm: 2 },
										color: pathname === '/admin' ? 'secondary.main' : 'text.secondary',
										fontWeight: 700,
										textTransform: 'none',
										bgcolor: pathname === '/admin' ? 'secondary.50' : 'transparent',
										'&:hover': { bgcolor: 'secondary.50' }
									}}
								>
									Admin
								</Button>
							</Link>
						)}
					</Box>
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
							sx={{
								textTransform: 'none',
								fontWeight: 600,
								borderRadius: 2,
								borderColor: 'divider',
								color: 'text.secondary',
								minWidth: { xs: 'auto', sm: 64 },
								px: { xs: 1, sm: 2 },
								'&:hover': {
									backgroundColor: 'error.50',
									color: 'error.main',
									borderColor: 'error.light'
								}
							}}
						>
							<LogoutOutlinedIcon fontSize="small" sx={{ mr: { xs: 0, sm: 1 } }} />
							<Box component="span" sx={{ display: { xs: 'none', sm: 'block' } }}>
								Logout
							</Box>
						</Button>
					</Box>
				)}
			</Toolbar>
		</AppBar>
	);
};

export default Header;
