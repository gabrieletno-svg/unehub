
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
  UserCredential
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp as firestoreServerTimestamp, Firestore, getDoc } from 'firebase/firestore';
import { Database, ref, set as rtdbSet, onDisconnect, serverTimestamp as rtdbServerTimestamp } from 'firebase/database';
import { useFirebase } from '@/firebase';


const googleProvider = new GoogleAuthProvider();

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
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
        // Use a displayName from the user object, or generate one from the email
        const displayName = user.displayName || user.email?.split('@')[0] || 'Utilizador';
        
        const userPayload = {
            displayName: displayName,
            email: user.email?.toLowerCase() || '',
            photoURL: user.photoURL || '',
            lastLogin: firestoreServerTimestamp(),
            uid: user.uid,
            organizationId: organizationId,
        };

        // Use merge:true so we can safely call this function for both new and existing users.
        // It will create the doc if it doesn't exist, and update it if it does, without overwriting existing fields.
        await setDoc(userDocRef, userPayload, { merge: true });

    } catch (error) {
        console.error("Error creating/updating user in DB:", error);
        // Re-throw the error to be caught by the calling function if needed
        throw error;
    }
}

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

    onDisconnect(userStatusRef).set(onDisconnectPayload);
    rtdbSet(userStatusRef, presencePayload);
}


export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { auth, firestore: db, rtdb, user: currentUser, isUserLoading: loading } = useFirebase();

  useEffect(() => {
    if (currentUser && rtdb) {
        managePresence(rtdb, currentUser);
    }
  }, [currentUser, rtdb]);

  const handleAuthAction = async (authPromise: Promise<UserCredential>) => {
      try {
          const userCredential = await authPromise;
          if (userCredential.user && db) {
            // Check if this is a new user by checking for creation time
            const metadata = userCredential.user.metadata;
            if (metadata.creationTime === metadata.lastSignInTime) {
                // This is a new user registration.
                await createUserInDb(db, userCredential.user);
            }
          }
          return userCredential;
      } catch (error) {
          // Re-throw the error to be handled by the component calling the auth function
          throw error;
      }
  };

  const updateUserProfile = async (updates: { displayName?: string; photoURL?: string }) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, updates);
      if (db) {
         await setDoc(doc(db, 'users', auth.currentUser.uid), updates, { merge: true });
      }
      await auth.currentUser.reload();
      // The user state will be updated by the onAuthStateChanged in FirebaseProvider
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
  }), [currentUser, loading, auth, db]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
