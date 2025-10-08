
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
import { doc, setDoc, getDoc, serverTimestamp, Firestore } from 'firebase/firestore';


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

const createUserInFirestore = async (db: Firestore, user: User) => {
    const userRef = doc(db, 'users', user.uid);
    const { displayName, email, photoURL } = user;
    
    // Usar setDoc com merge: true garante que os dados são criados ou atualizados
    // a cada login, mantendo o perfil do utilizador sincronizado.
    await setDoc(userRef, {
        displayName,
        email,
        photoURL,
        lastLogin: serverTimestamp(),
        // O `createdAt` só será definido se o documento não existir,
        // graças à lógica interna do `serverTimestamp` em operações de `merge`.
        // Para ser mais explícito, pode-se verificar a existência primeiro apenas para este campo.
        createdAt: (await getDoc(userRef)).exists() ? undefined : serverTimestamp(),
    }, { merge: true });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Agora, esta função também atualiza os dados em cada login,
        // garantindo que o perfil no Firestore está sempre sincronizado.
        await createUserInFirestore(db, user);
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
      await setDoc(userRef, updates, { merge: true });
      // Forçar a atualização do estado do currentUser para refletir as mudanças imediatamente na UI
      const newUser = { ...auth.currentUser, ...updates } as User;
      setCurrentUser(newUser);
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
