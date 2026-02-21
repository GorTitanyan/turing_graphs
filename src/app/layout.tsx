import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { ThemeProvider } from '@mui/material';
import { theme } from '../../styles/componentsStyles';
import ClientLayout from './ClientLayout';
import '../../styles/globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
	title: {
		default: 'Turing Graphs',
		template: '%s | Turing Graphs'
	},
	description: 'Turing Graphs Portal',
	icons: {
		icon: '/logo.png', // This will explicitly point Next.js to the image in your public folder
		shortcut: '/logo.png',
		apple: '/logo.png'
	}
};

export default function RootLayout({
	children
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en">
			<body>
				<AppRouterCacheProvider>
					<ThemeProvider theme={theme}>
						<ClientLayout>{children}</ClientLayout>
					</ThemeProvider>
				</AppRouterCacheProvider>
			</body>
		</html>
	);
}
