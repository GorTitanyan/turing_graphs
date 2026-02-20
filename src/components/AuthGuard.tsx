'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePathname, useRouter } from 'next/navigation';
import { Box, CircularProgress } from '@mui/material';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
	const { user, loading } = useAuth();
	const router = useRouter();
	const pathname = usePathname();

	// We use another state to avoid hydration mismatch with Next.js router
	const [isReady, setIsReady] = useState(false);

	useEffect(() => {
		if (!loading) {
			if (!user && pathname !== '/auth') {
				router.push('/auth');
			} else if (user && pathname === '/auth') {
				router.push('/');
			} else {
				setIsReady(true);
			}
		}
	}, [user, loading, pathname, router]);

	if (loading || !isReady) {
		return (
			<Box
				sx={{
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					minHeight: '100vh',
					backgroundColor: '#f8fafc'
				}}
			>
				<CircularProgress />
			</Box>
		);
	}

	return <>{children}</>;
}
