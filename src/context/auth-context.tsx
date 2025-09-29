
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
  const [loading, setLoading] = useState(true); // Permanece true até a primeira verificação do Firebase

  useEffect(() => {
    // onAuthStateChanged retorna uma função de unsubscribe
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      setCurrentUser(user);
      // Uma vez que a verificação inicial é feita, o carregamento está completo para toda a sessão.
      setLoading(false);
    });

    // Limpa o listener quando o componente AuthProvider é desmontado
    return () => unsubscribe();
  }, []); // O array de dependências vazio garante que este useEffect execute apenas uma vez

  const value = useMemo(() => ({
    currentUser,
    loading,
    login: (email, password) => signInWithEmailAndPassword(firebaseAuth, email, password),
    signup: (email, password) => createUserWithEmailAndPassword(firebaseAuth, email, password),
    logout: () => signOut(firebaseAuth),
    loginWithGoogle: () => signInWithPopup(firebaseAuth, googleProvider),
  }), [currentUser, loading]);

  // Não renderiza os filhos até que o estado inicial de autenticação seja resolvido
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
