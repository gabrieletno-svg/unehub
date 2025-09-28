// Import the functions you need from the SDKs you need
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// Your web app's Firebase configuration
const firebaseConfig = {
  projectId: 'studio-4756361283-9cf8c',
  appId: '1:796467256305:web:e187c13525a68b12b7c250',
  apiKey: 'AIzaSyDWugKlkr9O9OjiuN3rAajJGMhp399_4u8',
  authDomain: 'studio-4756361283-9cf8c.firebaseapp.com',
  measurementId: '',
  messagingSenderId: '796467256305',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export { app, db };
