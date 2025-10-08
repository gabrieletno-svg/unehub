
'use client';

import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  User,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
  Auth,
} from 'firebase/auth';
import { auth, db } from '@/lib/firebase'; // Import singletons
import { doc, setDoc, serverTimestamp, Firestore } from 'firebase/firestore';


const googleProvider = new GoogleAuthProvider();

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  login: typeof signInWithEmailAndPassword;
  signup: typeof createUserWithEmailAndPassword;
  logout: typeof signOut;
  loginWithGoogle: () => Promise<any>;
  updateUserProfile: (updates: { displayName?: string; photoURL?: string }) => Promise<void>;
  auth: Auth;
  db: Firestore;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

const createUserInFirestore = (db: Firestore, user: User) => {
    const userRef = doc(db, 'users', user.uid);
    const { displayName, photoURL } = user;
    // Normalize email to lowercase for case-insensitive searching. This is critical.
    const email = user.email?.toLowerCase() || '';
    
    // Use setDoc with merge: true to create or update the user document.
    // This operation is safe during initialization because it can be queued offline by the SDK.
    // We don't await this promise to prevent blocking the UI.
    setDoc(userRef, {
        displayName,
        email, // Use the normalized email
        photoURL,
        lastLogin: serverTimestamp(),
        uid: user.uid
    }, { merge: true }).catch(error => {
        // Log any errors, but don't let it crash the app.
        console.error("Error creating/updating user in Firestore:", error);
    });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // Trigger the Firestore write operation, but don't block for it.
        createUserInFirestore(db, user);
      }
      // Set the user and loading state immediately to unblock the UI.
      setCurrentUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []); 

  const handleAuthAction = async (authPromise: Promise<any>) => {
      try {
          const userCredential = await authPromise;
          // The user creation/update logic is handled by the onAuthStateChanged listener.
          return userCredential;
      } catch (error) {
          throw error;
      }
  };

  const updateUserProfile = async (updates: { displayName?: string; photoURL?: string }) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, updates);
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await setDoc(userRef, updates, { merge: true });
      // Force a re-render with the updated user info by creating a new object.
      setCurrentUser(prevUser => prevUser ? ({ ...prevUser, ...updates }) : null);
    }
  };
  
  const value = useMemo(() => ({
    currentUser,
    loading,
    login: (email, password) => handleAuthAction(signInWithEmailAndPassword(auth, email, password)),
    signup: (email, password) => handleAuthAction(createUserWithEmailAndPassword(auth, email, password)),
    logout: () => signOut(auth),
    loginWithGoogle: () => handleAuthAction(signInWithPopup(auth, googleProvider)),
    updateUserProfile,
    auth,
    db
  }), [currentUser, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
