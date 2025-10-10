
// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';
import { getFunctions } from 'firebase/functions';


// Your web app's Firebase configuration
// In the App Router, publicRuntimeConfig is not available on the client.
// We must use environment variables prefixed with NEXT_PUBLIC_.
const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
};

// Validate that all necessary Firebase environment variables are set.
// This provides a clear error message during development if a key is missing.
for (const [key, value] of Object.entries(firebaseConfig)) {
  if (!value) {
    // databaseURL is optional for this check as it's new
    if (key === 'databaseURL') continue;
    
    throw new Error(
      `Firebase configuration error: Missing environment variable NEXT_PUBLIC_FIREBASE_${key.toUpperCase().replace(/([A-Z])/g, '_$1')}`
    );
  }
}


// Initialize Firebase App Singleton
// This pattern ensures that initializeApp is called only once.
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize and export Firebase services as singletons
const auth = getAuth(app);
const db = getFirestore(app);
const rtdb = getDatabase(app);
const functions = getFunctions(app);

export { app, auth, db, rtdb, functions };
