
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
import { auth, db, rtdb } from '@/lib/firebase'; // Import singletons
import { doc, setDoc, serverTimestamp, Firestore, getDoc } from 'firebase/firestore';
import { Database } from 'firebase/database';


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
  rtdb: Database;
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
    const email = user.email?.toLowerCase() || '';
    
    // CORREÇÃO: Garante que `searchName` nunca é `undefined`.
    // Se `displayName` for nulo, `searchName` será uma string vazia.
    const searchName = displayName ? displayName.toLowerCase() : '';

    setDoc(userRef, {
        displayName: displayName || '', // Garante que displayName não é nulo
        email,
        photoURL: photoURL || '', // Garante que photoURL não é nulo
        lastLogin: serverTimestamp(),
        uid: user.uid,
        searchName: searchName,
    }, { merge: true }).catch(error => {
        console.error("Error creating/updating user in Firestore:", error);
    });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // A operação é "fire and forget" para não bloquear a UI.
        createUserInFirestore(db, user);
      }
      setCurrentUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []); 

  const handleAuthAction = async (authPromise: Promise<any>) => {
      try {
          const userCredential = await authPromise;
          return userCredential;
      } catch (error) {
          throw error;
      }
  };

  const updateUserProfile = async (updates: { displayName?: string; photoURL?: string }) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, updates);
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const dataToUpdate: any = {...updates};
      if (updates.displayName) {
          dataToUpdate.searchName = updates.displayName.toLowerCase();
      }
      await setDoc(userRef, dataToUpdate, { merge: true });
      // Força a atualização do estado do currentUser no contexto
      const updatedUser = { ...auth.currentUser, ...updates };
      setCurrentUser(updatedUser as User);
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
    db,
    rtdb,
  }), [currentUser, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
