import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// On the live site the login page comes from our own domain (see rewrites in next.config.ts).
const LIVE_HOST = 'turing-graphs.vercel.app';
const authDomain =
	typeof window !== 'undefined' && window.location.hostname === LIVE_HOST
		? LIVE_HOST
		: 'turinggraphs.firebaseapp.com';

const firebaseConfig = {
	apiKey: 'AIzaSyDd9gywnb4uuGWotJw5ahYS2rrKvmM01eQ',
	authDomain,
	projectId: 'turinggraphs',
	storageBucket: 'turinggraphs.firebasestorage.app',
	messagingSenderId: '448554353563',
	appId: '1:448554353563:web:ceeeedaede9a0d31dc973e',
	measurementId: 'G-NNH0QLNN04'
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
