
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
import { app, auth as firebaseAuth } from '@/lib/firebase'; // Import auth from your firebase config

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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []); 

  const updateUserProfile = async (updates: { displayName?: string; photoURL?: string }) => {
    if (firebaseAuth.currentUser) {
      await updateProfile(firebaseAuth.currentUser, updates);
      // Manually update the state to trigger re-render
      setCurrentUser(prevUser => prevUser ? ({ ...prevUser, ...updates } as User) : null);
    }
  };

  const value = useMemo(() => ({
    currentUser,
    loading,
    login: (email, password) => signInWithEmailAndPassword(firebaseAuth, email, password),
    signup: (email, password) => createUserWithEmailAndPassword(firebaseAuth, email, password),
    logout: () => signOut(firebaseAuth),
    loginWithGoogle: () => signInWithPopup(firebaseAuth, googleProvider),
    updateUserProfile,
  }), [currentUser, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
