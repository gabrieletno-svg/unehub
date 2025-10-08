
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
    
    // Usa setDoc com merge: true para criar ou atualizar o documento do utilizador.
    // Esta operação é segura durante a inicialização, pois pode ser enfileirada offline pelo SDK.
    try {
        await setDoc(userRef, {
            displayName,
            email,
            photoURL,
            lastLogin: serverTimestamp(),
        }, { merge: true });

        // Para evitar race conditions, a data de criação pode ser gerida por uma Cloud Function no futuro
        // ou aceitar que a 'lastLogin' pode ser usada para inferir a criação no primeiro login.
        // A solução mais segura agora é focar-se na escrita.

    } catch (error) {
        console.error("Error creating/updating user in Firestore:", error);
        // Não lançar o erro para não quebrar a aplicação, apenas logar.
    }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // Dispara a operação de escrita no Firestore, mas não a espera (remove await).
        // O SDK do Firebase irá geri-la em segundo plano, mesmo que o cliente esteja momentaneamente offline.
        createUserInFirestore(db, user);
      }
      // Define o utilizador e o estado de carregamento imediatamente, sem bloquear a UI.
      setCurrentUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []); 

  const handleAuthAction = async (authPromise: Promise<any>) => {
      try {
          const userCredential = await authPromise;
          // A lógica de criação/atualização no Firestore é tratada pelo onAuthStateChanged.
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
      // Clonar o objeto para garantir que o React deteta a mudança de estado
      const newUser = { ...auth.currentUser } as User;
      if (updates.displayName) newUser.displayName = updates.displayName;
      if (updates.photoURL) newUser.photoURL = updates.photoURL;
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
