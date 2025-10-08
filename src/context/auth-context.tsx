
'use client';

import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  User,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { app, auth as firebaseAuth, db } from '@/lib/firebase';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';


const googleProvider = new GoogleAuthProvider();

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  login: typeof signInWithEmailAndPassword;
  signup: typeof createUserWithEmailAndPassword;
  logout: typeof signOut;
  loginWithGoogle: () => Promise<any>;
  updateUserProfile: (updates: { displayName?: string; photoURL?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

const createUserInFirestore = async (user: User) => {
    const userRef = doc(db, 'users', user.uid);
    const docSnap = await getDoc(userRef);

    if (!docSnap.exists()) {
        const { displayName, email, photoURL } = user;
        await setDoc(userRef, {
            displayName,
            email,
            photoURL,
            createdAt: serverTimestamp(),
            lastLogin: serverTimestamp(),
        });
    } else {
         await setDoc(userRef, { lastLogin: serverTimestamp() }, { merge: true });
    }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      if (user) {
        setCurrentUser(user);
        createUserInFirestore(user).finally(() => setLoading(false));
      } else {
        setCurrentUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []); 

  const handleAuthAction = async (authPromise: Promise<any>) => {
      setLoading(true);
      try {
          const userCredential = await authPromise;
          if (userCredential.user) {
              await createUserInFirestore(userCredential.user);
          }
          return userCredential;
      } catch (error) {
          throw error;
      } finally {
        setLoading(false);
      }
  };

  const updateUserProfile = async (updates: { displayName?: string; photoURL?: string }) => {
    if (firebaseAuth.currentUser) {
      await updateProfile(firebaseAuth.currentUser, updates);
      // Also update in Firestore
      const userRef = doc(db, 'users', firebaseAuth.currentUser.uid);
      await setDoc(userRef, updates, { merge: true });
      // Manually update the state to trigger re-render
      setCurrentUser(prevUser => prevUser ? ({ ...prevUser, ...updates } as User) : null);
    }
  };

  const value = useMemo(() => ({
    currentUser,
    loading,
    login: (email, password) => handleAuthAction(signInWithEmailAndPassword(firebaseAuth, email, password)),
    signup: (email, password) => handleAuthAction(createUserWithEmailAndPassword(firebaseAuth, email, password)),
    logout: () => signOut(firebaseAuth),
    loginWithGoogle: () => handleAuthAction(signInWithPopup(firebaseAuth, googleProvider)),
    updateUserProfile,
  }), [currentUser, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
