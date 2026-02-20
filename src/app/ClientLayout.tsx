'use client';

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../context/AuthContext';
import AuthGuard from '@/components/AuthGuard';
import Header from '@/ui/common/header/Header';

const queryClient = new QueryClient();

export default function ClientLayout({ children }: { children: React.ReactNode }) {
	return (
		<AuthProvider>
			<AuthGuard>
				<Header />
				<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
			</AuthGuard>
		</AuthProvider>
	);
}
