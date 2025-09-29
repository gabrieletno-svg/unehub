// Import the functions you need from the SDKs you need
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import getConfig from 'next/config';

// As a workaround for the bug where the .env file cannot be edited, we are getting the
// Firebase config from the next.config.ts file.
const { serverRuntimeConfig } = getConfig();
const firebaseConfig = serverRuntimeConfig.firebaseConfig;


// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app);

export { app, db };
