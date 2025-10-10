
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
import { auth, db, rtdb } from '@/lib/firebase';
import { doc, setDoc, serverTimestamp as firestoreServerTimestamp, Firestore, getDoc } from 'firebase/firestore';
import { Database, ref, set as rtdbSet, onDisconnect, serverTimestamp as rtdbServerTimestamp, goOffline, goOnline } from 'firebase/database';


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

const createUserInDb = (db: Firestore, user: User) => {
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
            uid: user.uid,
            organizationId: organizationId,
        };

        // Use merge:true to create or update without overwriting existing fields
        setDoc(userDocRef, userPayload, { merge: true });

    } catch (error) {
        console.error("Error creating/updating user in DB:", error);
    }
}

const managePresence = (rtdb: Database, user: User) => {
    const userStatusRef = ref(rtdb, `/status/${user.uid}`);

    goOnline(rtdb);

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
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // Run DB sync in the background without blocking UI
        createUserInDb(db, user);
        managePresence(rtdb, user);
        
        const userWithDisplayName = {
          ...user,
          displayName: user.displayName || user.email?.split('@')[0] || 'Utilizador',
        } as User;
        
        setCurrentUser(userWithDisplayName);

      } else {
        if (currentUser) {
          // If there was a user and now there isn't (logout), go offline.
          goOffline(rtdb);
        }
        setCurrentUser(null);
      }
      setLoading(false);
    });

    return () => {
      unsubscribe();
    };
  }, [currentUser, rtdb]);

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
      
      // The onAuthStateChanged listener will handle the DB sync automatically
      await auth.currentUser.reload();
      
      // Manually update the user in the context to reflect changes immediately
      setCurrentUser(auth.currentUser);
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
