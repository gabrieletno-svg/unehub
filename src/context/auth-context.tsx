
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
import { Database, ref, set as rtdbSet } from 'firebase/database';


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

const createUserInDb = async (db: Firestore, rtdb: Database, user: User) => {
    if (!user) return;

    const userDocRef = doc(db, 'users', user.uid);
    const organizationId = "ORG_X"; 

    try {
        // Define um displayName padrão se não existir, usando o email.
        const displayName = user.displayName || user.email?.split('@')[0] || 'Utilizador';
        
        // Define o payload de dados a ser salvo.
        // O `merge: true` na chamada setDoc irá fundir estes dados com quaisquer dados existentes.
        const userPayload = {
            displayName: displayName,
            email: user.email?.toLowerCase() || '',
            photoURL: user.photoURL || '',
            lastLogin: serverTimestamp(),
            uid: user.uid,
            organizationId: organizationId,
            is_active: true,
        };

        // Usa setDoc com { merge: true } para criar o documento se não existir,
        // ou para atualizar (fundir) se ele já existir.
        // Isto elimina a necessidade de um getDoc() inicial, resolvendo o erro de permissão.
        await setDoc(userDocRef, userPayload, { merge: true });
        
        const userRtdbRef = ref(rtdb, `users/${user.uid}`);
        await rtdbSet(userRtdbRef, userPayload);

    } catch (error) {
        console.error("Error creating/updating user in DB:", error);
    }
}


export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Assegura que o perfil está sincronizado com a base de dados
        await createUserInDb(db, rtdb, user);
        
        // Após a sincronização, busca o perfil atualizado do Firestore para garantir que
        // o estado da UI (currentUser) tenha os dados mais completos.
        const userInDb = await getDoc(doc(db, 'users', user.uid));
        if (userInDb.exists()) {
             // Funde o objeto do Auth com os dados do Firestore
             setCurrentUser({ ...user, ...userInDb.data() } as User);
        } else {
             setCurrentUser(user);
        }
      } else {
        setCurrentUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []); 

  const handleAuthAction = async (authPromise: Promise<any>) => {
      try {
          const userCredential = await authPromise;
          // Após a autenticação, chama a função para garantir que os dados estão na DB
          if (userCredential.user) {
              await createUserInDb(db, rtdb, userCredential.user);
          }
          return userCredential;
      } catch (error) {
          throw error;
      }
  };

  const updateUserProfile = async (updates: { displayName?: string; photoURL?: string }) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, updates);
      
      // Força uma recarga do utilizador para obter os dados mais recentes do perfil
      await auth.currentUser.reload();
      const updatedUser = auth.currentUser;

      // Re-aciona a atualização/criação do utilizador na base de dados com os novos dados
      await createUserInDb(db, rtdb, updatedUser);
      
      // Atualiza o estado local para refletir as mudanças imediatamente na UI
      setCurrentUser(prevUser => prevUser ? { ...prevUser, ...updates } as User : null);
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
