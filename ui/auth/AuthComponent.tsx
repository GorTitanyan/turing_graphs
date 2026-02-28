'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';

// MUI Core
import {
	Box,
	Paper,
	Typography,
	TextField,
	Button,
	IconButton,
	InputAdornment,
	Stack,
	Divider,
	CircularProgress,
	Collapse,
	Alert
} from '@mui/material';

// MUI Icons
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';

import {
	signInWithEmailAndPassword,
	createUserWithEmailAndPassword,
	signInWithPopup,
	signInWithRedirect,
	getRedirectResult,
	GoogleAuthProvider,
	getAdditionalUserInfo
} from 'firebase/auth';
import { auth, db } from '../../firebaseConfigs';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useRouter } from 'next/navigation';

export default function AuthComponent() {
	const [isLogin, setIsLogin] = useState(true);
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');
	const router = useRouter();

	useEffect(() => {
		const checkRedirect = async () => {
			try {
				const result = await getRedirectResult(auth);
				if (result) {
					setLoading(true);
					const additionalInfo = getAdditionalUserInfo(result);
					if (additionalInfo?.isNewUser) {
						const user = result.user;
						await setDoc(doc(db, 'users', user.uid), {
							_id: user.uid,
							email: user.email,
							role: user.email === 'gor.titanyan.goya@gmail.com' ? 'admin' : 'user',
							createdAt: serverTimestamp()
						});
					}
					router.push('/');
				}
			} catch (err: any) {
				console.error('Redirect result error:', err);
				setError(err.message || 'Google authentication failed');
			}
		};
		checkRedirect();
	}, [router]);

	const handleEmailAuth = async (e: React.FormEvent) => {
		e.preventDefault();
		setLoading(true);
		setError('');

		try {
			if (isLogin) {
				await signInWithEmailAndPassword(auth, email, password);
				router.push('/');
			} else {
				const userCredential = await createUserWithEmailAndPassword(auth, email, password);
				const user = userCredential.user;
				await setDoc(doc(db, 'users', user.uid), {
					_id: user.uid,
					email: user.email,
					role: user.email === 'gor.titanyan.goya@gmail.com' ? 'admin' : 'user',
					createdAt: serverTimestamp()
				});
				router.push('/');
			}
			// Depending on your routing, handle redirect here if necessary
		} catch (err: any) {
			setError(err.message || 'Authentication failed');
		} finally {
			setLoading(false);
		}
	};

	const handleGoogleAuth = async () => {
		setLoading(true);
		setError('');
		try {
			const provider = new GoogleAuthProvider();
			const result = await signInWithPopup(auth, provider);

			const additionalInfo = getAdditionalUserInfo(result);
			if (additionalInfo?.isNewUser) {
				const user = result.user;
				await setDoc(doc(db, 'users', user.uid), {
					_id: user.uid,
					email: user.email,
					role: user.email === 'gor.titanyan.goya@gmail.com' ? 'admin' : 'user',
					createdAt: serverTimestamp()
				});
			}

			router.push('/');
			setLoading(false);
		} catch (err: any) {
			if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/popup-blocked') {
				try {
					const provider = new GoogleAuthProvider();
					await signInWithRedirect(auth, provider);
					// Do not set loading to false here, because we are redirecting away
				} catch (redirectErr: any) {
					setError(redirectErr.message || 'Google authentication redirect failed');
					setLoading(false);
				}
			} else {
				setError(err.message || 'Google authentication failed');
				setLoading(false);
			}
		}
	};

	return (
		<Box
			sx={{
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				minHeight: '100vh',
				backgroundColor: '#f8fafc',
				position: 'relative',
				overflow: 'hidden',
				p: 2
			}}
		>
			{/* Background decoration bubble */}
			<Box
				sx={{
					position: 'absolute',
					top: '50%',
					left: '50%',
					transform: 'translate(-50%, -50%)',
					width: '100%',
					maxWidth: 500,
					height: 400,
					background:
						'linear-gradient(to top right, rgba(99, 102, 241, 0.2), rgba(168, 85, 247, 0.2))',
					filter: 'blur(100px)',
					borderRadius: '50%',
					pointerEvents: 'none'
				}}
			/>

			<motion.div
				initial={{ opacity: 0, scale: 0.95, y: 10 }}
				animate={{ opacity: 1, scale: 1, y: 0 }}
				transition={{ duration: 0.4, ease: 'easeOut' }}
				style={{ width: '100%', maxWidth: 450, position: 'relative' }}
			>
				<Paper
					elevation={0}
					sx={{
						p: { xs: 4, sm: 5 },
						borderRadius: 4,
						backgroundColor: 'rgba(255, 255, 255, 0.8)',
						backdropFilter: 'blur(16px)',
						border: '1px solid rgba(255, 255, 255, 0.6)',
						boxShadow: '0 25px 50px -12px rgba(224, 231, 255, 0.5)'
					}}
				>
					<Box sx={{ textAlign: 'center', mb: 4 }}>
						<motion.div
							key={isLogin ? 'login-title' : 'register-title'}
							initial={{ opacity: 0, y: -5 }}
							animate={{ opacity: 1, y: 0 }}
						>
							<Typography
								variant="h4"
								component="h1"
								fontWeight={800}
								sx={{
									background: 'linear-gradient(to bottom right, #312e81, #334155)',
									WebkitBackgroundClip: 'text',
									WebkitTextFillColor: 'transparent'
								}}
							>
								{isLogin ? 'Welcome Back' : 'Create Account'}
							</Typography>
						</motion.div>
						<Typography variant="body2" sx={{ color: 'text.secondary', mt: 1, fontWeight: 500 }}>
							{isLogin
								? 'Enter your details to access your account'
								: 'Sign up to get started with our platform'}
						</Typography>
					</Box>

					<Collapse in={!!error}>
						<Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
							{error}
						</Alert>
					</Collapse>

					<form onSubmit={handleEmailAuth}>
						<Stack spacing={3}>
							<TextField
								fullWidth
								label="Email address"
								type="email"
								variant="outlined"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								required
								InputProps={{
									startAdornment: (
										<InputAdornment position="start">
											<EmailOutlinedIcon color="action" />
										</InputAdornment>
									),
									sx: { borderRadius: 3, bgcolor: 'rgba(255, 255, 255, 0.6)' }
								}}
							/>

							<TextField
								fullWidth
								label="Password"
								type={showPassword ? 'text' : 'password'}
								variant="outlined"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								required
								InputProps={{
									startAdornment: (
										<InputAdornment position="start">
											<LockOutlinedIcon color="action" />
										</InputAdornment>
									),
									endAdornment: (
										<InputAdornment position="end">
											<IconButton onClick={() => setShowPassword(!showPassword)} edge="end">
												{showPassword ? <VisibilityOff /> : <Visibility />}
											</IconButton>
										</InputAdornment>
									),
									sx: { borderRadius: 3, bgcolor: 'rgba(255, 255, 255, 0.6)' }
								}}
							/>

							{isLogin && (
								<Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: -1 }}>
									<Button
										variant="text"
										size="small"
										sx={{ textTransform: 'none', fontWeight: 600, color: 'primary.main' }}
									>
										Forgot password?
									</Button>
								</Box>
							)}

							<Button
								type="submit"
								variant="contained"
								disabled={loading}
								fullWidth
								size="large"
								sx={{
									py: 1.5,
									borderRadius: 3,
									textTransform: 'none',
									fontSize: '1rem',
									fontWeight: 600,
									background: 'linear-gradient(to right, #4f46e5, #4338ca)',
									boxShadow: '0 10px 15px -3px rgba(199, 210, 254, 1)',
									'&:hover': {
										background: 'linear-gradient(to right, #6366f1, #4f46e5)'
									}
								}}
							>
								{loading ? (
									<CircularProgress size={24} color="inherit" />
								) : (
									<AnimatePresence mode="wait">
										<motion.span
											key={isLogin ? 'login-btn' : 'register-btn'}
											initial={{ opacity: 0, y: -10 }}
											animate={{ opacity: 1, y: 0 }}
											exit={{ opacity: 0, y: 10 }}
											transition={{ duration: 0.15 }}
										>
											{isLogin ? 'Sign In' : 'Create Account'}
										</motion.span>
									</AnimatePresence>
								)}
							</Button>
						</Stack>
					</form>

					<Box sx={{ mt: 4, mb: 3 }}>
						<Divider>
							<Typography
								variant="caption"
								sx={{
									color: 'text.secondary',
									fontWeight: 700,
									letterSpacing: 1,
									textTransform: 'uppercase'
								}}
							>
								Or continue with
							</Typography>
						</Divider>
					</Box>

					<Button
						variant="outlined"
						fullWidth
						size="large"
						disabled={loading}
						onClick={handleGoogleAuth}
						sx={{
							py: 1.5,
							borderRadius: 3,
							textTransform: 'none',
							fontSize: '0.95rem',
							fontWeight: 600,
							color: 'text.primary',
							borderColor: 'divider',
							bgcolor: 'background.paper',
							'&:hover': {
								bgcolor: 'rgba(248, 250, 252, 0.5)',
								borderColor: 'grey.300'
							},
							gap: 1.5
						}}
					>
						<Box sx={{ position: 'relative', width: 22, height: 22 }}>
							<Image
								src="/googleIcon.png"
								alt="Google logo"
								fill
								style={{ objectFit: 'contain' }}
							/>
						</Box>
						Google
					</Button>

					<Typography
						variant="body2"
						sx={{ textAlign: 'center', mt: 4, fontWeight: 500, color: 'text.secondary' }}
					>
						{isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
						<Button
							variant="text"
							onClick={() => {
								setIsLogin(!isLogin);
								setError('');
								setPassword('');
							}}
							sx={{
								p: 0,
								minWidth: 'auto',
								textTransform: 'none',
								fontWeight: 700,
								color: 'primary.main',
								'&:hover': { background: 'transparent', color: 'primary.dark' }
							}}
						>
							{isLogin ? 'Sign up for free' : 'Sign in instead'}
						</Button>
					</Typography>
				</Paper>
			</motion.div>
		</Box>
	);
}
