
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

const createUserInDb = (db: Firestore, rtdb: Database, user: User) => {
    // Hardcoded organizationId for now, can be made dynamic later
    const organizationId = "ORG_X"; 

    // Firestore user document
    const userDocRef = doc(db, 'users', user.uid);
    setDoc(userDocRef, {
        displayName: user.displayName || '',
        email: user.email || '',
        photoURL: user.photoURL || '',
        lastLogin: serverTimestamp(),
        uid: user.uid,
        organizationId: organizationId,
    }, { merge: true }).catch(error => {
        console.error("Error creating/updating user in Firestore:", error);
    });

    // Realtime Database user document
    const userRtdbRef = ref(rtdb, `users/${user.uid}`);
    rtdbSet(userRtdbRef, {
        displayName: user.displayName || '',
        email: user.email || '',
        photoURL: user.photoURL || '',
        organizationId: organizationId,
        is_active: true
    }).catch(error => {
        console.error("Error creating/updating user in RTDB:", error);
    });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // This operation is "fire and forget" to not block the UI.
        // It writes to both Firestore and RTDB.
        createUserInDb(db, rtdb, user);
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
      
      // Force a reload of the user to get the latest profile data
      await auth.currentUser.reload();
      const updatedUser = auth.currentUser;

      // Re-trigger the database user creation/update
      createUserInDb(db, rtdb, updatedUser);
      
      setCurrentUser(updatedUser);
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
