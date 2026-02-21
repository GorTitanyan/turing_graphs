'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, db } from '../../firebaseConfigs';
import { doc, getDoc } from 'firebase/firestore';

interface AuthContextType {
	user: User | null;
	userData: any | null;
	loading: boolean;
	logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
	user: null,
	userData: null,
	loading: true,
	logout: async () => {}
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
	const [user, setUser] = useState<User | null>(null);
	const [userData, setUserData] = useState<any | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
			setUser(currentUser);
			if (currentUser) {
				try {
					const docRef = doc(db, 'users', currentUser.uid);
					const docSnap = await getDoc(docRef);
					if (docSnap.exists()) {
						setUserData({ id: docSnap.id, ...docSnap.data() });
					} else {
						setUserData(null);
					}
				} catch (error: any) {
					console.error('Error fetching user data', error);
					// If the user's connection dropped or Firestore hasn't responded,
					// we just proceed without userData for now instead of crashing
					if (error?.message?.includes('offline')) {
						console.warn('Firestore is offline. User data may be incomplete.');
					}
					setUserData(null);
				}
			} else {
				setUserData(null);
			}
			setLoading(false);
		});

		return () => unsubscribe();
	}, []);

	const logout = async () => {
		try {
			await signOut(auth);
		} catch (error) {
			console.error('Logout error', error);
		}
	};

	return (
		<AuthContext.Provider value={{ user, userData, loading, logout }}>
			{children}
		</AuthContext.Provider>
	);
};
