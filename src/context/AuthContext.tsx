'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, db } from '../../firebaseConfigs';
import { doc, getDocFromServer, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';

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
		let unsubscribeSnapshot: (() => void) | null = null;

		const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
			setUser(currentUser);

			if (unsubscribeSnapshot) {
				unsubscribeSnapshot();
				unsubscribeSnapshot = null;
			}

			if (currentUser) {
				const docRef = doc(db, 'users', currentUser.uid);
				unsubscribeSnapshot = onSnapshot(
					docRef,
					async (docSnap) => {
						if (docSnap.exists()) {
							setUserData({ id: docSnap.id, ...docSnap.data() });
							setLoading(false);
						} else {
							// Profile doesn't exist (e.g. existing user before roles added)
							// Create it now
							setLoading(false); // set to false so app can at least render with local user
							try {
								// Offline, a profile can look missing. Ask the server first, so that an
								// existing profile (and its role) is never overwritten.
								const serverSnap = await getDocFromServer(docRef);
								if (serverSnap.exists()) return;

								await setDoc(docRef, {
									_id: currentUser.uid,
									email: currentUser.email,
									role: 'user',
									createdAt: serverTimestamp()
								});
								// onSnapshot will trigger again after setDoc to update userData
							} catch (err) {
								console.error('Failed to create missing user profile', err);
								setUserData(null);
							}
						}
					},
					(error) => {
						console.error('Error fetching user data', error);
						setUserData(null);
						setLoading(false);
					}
				);
			} else {
				setUserData(null);
				setLoading(false);
			}
		});

		return () => {
			unsubscribeAuth();
			if (unsubscribeSnapshot) unsubscribeSnapshot();
		};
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
