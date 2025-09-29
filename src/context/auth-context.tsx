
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
import { app } from '@/lib/firebase';

const auth = getAuth(app);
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
    const unsubscribe = onAuthStateChanged(auth, (user) => {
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
    login: (email, password) => signInWithEmailAndPassword(auth, email, password),
    signup: (email, password) => createUserWithEmailAndPassword(auth, email, password),
    logout: () => signOut(auth),
    loginWithGoogle: () => signInWithPopup(auth, googleProvider),
  }), [currentUser, loading]);

  // Não renderiza os filhos até que o estado inicial de autenticação seja resolvido
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
