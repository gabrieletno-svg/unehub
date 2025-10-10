
'use client';

import React, { createContext, useContext, useEffect, useMemo } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  User,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp as firestoreServerTimestamp, Firestore, getDoc } from 'firebase/firestore';
import { Database, ref, set as rtdbSet, onDisconnect, serverTimestamp as rtdbServerTimestamp } from 'firebase/database';
import { useFirebase, useUser } from '@/firebase';

const googleProvider = new GoogleAuthProvider();

// Type for the context that will be provided
interface AuthContextType {
  login: (email, password) => Promise<any>;
  signup: (email, password) => Promise<any>;
  logout: () => Promise<void>;
  loginWithGoogle: () => Promise<any>;
  updateUserProfile: (updates: { displayName?: string; photoURL?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Hook to use the auth context
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Helper to create user profile in Firestore
const createUserInDb = async (db: Firestore, user: User) => {
    if (!user) return;

    const userDocRef = doc(db, 'users', user.uid);
    const organizationId = "ORG_X"; 

    try {
        const displayName = user.displayName || user.email?.split('@')[0] || 'Utilizador';
        
        const userPayload = {
            displayName: displayName,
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
}

// Helper to manage user presence in Realtime Database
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
}

// The provider component
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { auth, firestore: db, rtdb } = useFirebase();
  const { user: currentUser } = useUser();

  // Effect to manage user presence when they are authenticated
  useEffect(() => {
    if (currentUser && rtdb) {
        managePresence(rtdb, currentUser);
    }
  }, [currentUser, rtdb]);

  const signup = async (email, password) => {
    if (!auth || !db) throw new Error("Firebase not initialized");
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    await createUserInDb(db, userCredential.user);
    return userCredential;
  };

  const loginWithGoogle = async () => {
    if (!auth || !db) throw new Error("Firebase not initialized");
    const userCredential = await signInWithPopup(auth, googleProvider);
    // Check if user exists in Firestore, if not, create them
    const userDocRef = doc(db, 'users', userCredential.user.uid);
    const docSnap = await getDoc(userDocRef);
    if (!docSnap.exists()) {
        await createUserInDb(db, userCredential.user);
    }
    return userCredential;
  };

  const updateUserProfile = async (updates: { displayName?: string; photoURL?: string }) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, updates);
      if (db) {
         await setDoc(doc(db, 'users', auth.currentUser.uid), updates, { merge: true });
      }
      // Reload is not strictly necessary as onAuthStateChanged will handle it, but can be useful
      // await auth.currentUser.reload();
    }
  };
  
  const value = useMemo(() => ({
    login: (email, password) => signInWithEmailAndPassword(auth, email, password),
    logout: () => signOut(auth),
    signup,
    loginWithGoogle,
    updateUserProfile,
  }), [auth, db]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
