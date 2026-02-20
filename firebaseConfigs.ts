import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
	apiKey: 'AIzaSyDd9gywnb4uuGWotJw5ahYS2rrKvmM01eQ',
	authDomain: 'turinggraphs.firebaseapp.com',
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
