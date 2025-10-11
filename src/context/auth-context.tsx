
'use client';

import React, { createContext, useContext, useEffect, useMemo, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  User,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp as firestoreServerTimestamp, Firestore, getDoc, updateDoc } from 'firebase/firestore';
import { Database, ref, set as rtdbSet, onDisconnect, serverTimestamp as rtdbServerTimestamp } from 'firebase/database';
import { useFirebase, useUser } from '@/firebase';

const googleProvider = new GoogleAuthProvider();

interface AuthContextType {
  login: (email, password) => Promise<any>;
  signup: (email, password) => Promise<any>;
  logout: () => Promise<void>;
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

const createUserInDb = async (db: Firestore, user: User) => {
    if (!user) return;

    const userDocRef = doc(db, 'users', user.uid);
    const organizationId = "ORG_X"; 

    try {
        const displayName = user.displayName || user.email?.split('@')[0] || 'Utilizador';
        
        const userPayload = {
            displayName,
            email: user.email?.toLowerCase() || '',
            photoURL: user.photoURL || '',
            lastLogin: firestoreServerTimestamp(),
            createdAt: firestoreServerTimestamp(),
            uid: user.uid,
            organizationId: organizationId,
        };
        await setDoc(userDocRef, userPayload, { merge: true });

    } catch (error) {
        console.error("Error creating/updating user in DB:", error);
        throw error;
    }
};

const managePresence = (rtdb: Database, user: User) => {
    if (!rtdb || !user) return;
    const userStatusRef = ref(rtdb, `/status/${user.uid}`);

    const presencePayload = {
        isOnline: true,
        lastChanged: rtdbServerTimestamp(),
    };

    const onDisconnectPayload = {
        isOnline: false,
        lastChanged: rtdbServerTimestamp(),
    };
    
    onDisconnect(userStatusRef).set(onDisconnectPayload).catch(err => console.error("Could not establish onDisconnect event", err));
    rtdbSet(userStatusRef, presencePayload).catch(err => console.error("Could not set user presence", err));
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { auth, firestore: db, rtdb } = useFirebase();
  const { user: currentUser } = useUser();

  useEffect(() => {
    if (currentUser && rtdb) {
        managePresence(rtdb, currentUser);
    }
  }, [currentUser, rtdb]);

  const handleAuthAction = useCallback(async (userCredential: { user: User }) => {
    if (!db) throw new Error("Firestore not initialized");
    
    const user = userCredential.user;
    const userDocRef = doc(db, 'users', user.uid);
    const docSnap = await getDoc(userDocRef);

    if (docSnap.exists()) {
        // Se o utilizador já existe, apenas atualiza a data do último login
        await updateDoc(userDocRef, { lastLogin: firestoreServerTimestamp() });
    } else {
        // Se for um novo utilizador (primeiro login com Google ou registo), cria o perfil
        await createUserInDb(db, user);
    }
    return userCredential;
  }, [db]);
  
  const signup = useCallback(async (email, password) => {
    if (!auth) throw new Error("Firebase auth not initialized");
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    return handleAuthAction(userCredential);
  }, [auth, handleAuthAction]);

  const login = useCallback(async (email, password) => {
      if (!auth) throw new Error("Firebase auth not initialized");
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      return handleAuthAction(userCredential);
  }, [auth, handleAuthAction]);

  const loginWithGoogle = useCallback(async () => {
    if (!auth) throw new Error("Firebase auth not initialized");
    const userCredential = await signInWithPopup(auth, googleProvider);
    return handleAuthAction(userCredential);
  }, [auth, handleAuthAction]);

  const updateUserProfile = useCallback(async (updates: { displayName?: string; photoURL?: string }) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, updates);
      if (db) {
         await setDoc(doc(db, 'users', auth.currentUser.uid), updates, { merge: true });
      }
    } else {
        throw new Error("No user is signed in to update profile.");
    }
  }, [auth, db]);
  
  const value = useMemo(() => ({
    login,
    logout: () => signOut(auth),
    signup,
    loginWithGoogle,
    updateUserProfile,
  }), [auth, login, signup, loginWithGoogle, updateUserProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

    