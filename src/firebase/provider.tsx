
'use client';

import React, { DependencyList, createContext, useContext, ReactNode, useMemo, useState, useEffect, useCallback } from 'react';
import { FirebaseApp } from 'firebase/app';
import { Firestore, doc, setDoc, serverTimestamp as firestoreServerTimestamp, getDoc, updateDoc } from 'firebase/firestore';
import {
  Auth,
  User,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Database, ref, set as rtdbSet, onDisconnect, serverTimestamp as rtdbServerTimestamp } from 'firebase/database';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';

// --- Type Definitions ---
interface FirebaseProviderProps {
  children: ReactNode;
  firebaseApp: FirebaseApp;
  firestore: Firestore;
  auth: Auth;
  rtdb: Database;
}

interface UserAuthState {
  user: User | null;
  isUserLoading: boolean;
  userError: Error | null;
  isAuthReady: boolean; // Novo estado de prontidão
}

interface AuthFunctions {
  login: (email, password) => Promise<any>;
  signup: (email, password) => Promise<any>;
  logout: () => Promise<void>;
  loginWithGoogle: () => Promise<any>;
  updateUserProfile: (updates: { displayName?: string; photoURL?: string }) => Promise<void>;
}

export interface FirebaseContextState extends UserAuthState {
  firebaseApp: FirebaseApp | null;
  firestore: Firestore | null;
  auth: Auth | null;
  rtdb: Database | null;
}

export interface FirebaseServicesAndUser extends FirebaseContextState, AuthFunctions {
  firebaseApp: FirebaseApp;
  firestore: Firestore;
  rtdb: Database;
  auth: Auth;
}

// --- Helper Functions ---
const googleProvider = new GoogleAuthProvider();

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
    const presencePayload = { isOnline: true, lastChanged: rtdbServerTimestamp() };
    const onDisconnectPayload = { isOnline: false, lastChanged: rtdbServerTimestamp() };
    
    onDisconnect(userStatusRef).set(onDisconnectPayload).catch(err => console.error("Could not establish onDisconnect event", err));
    rtdbSet(userStatusRef, presencePayload).catch(err => console.error("Could not set user presence", err));
};


// --- React Context and Provider ---
export const FirebaseContext = createContext<FirebaseServicesAndUser | undefined>(undefined);

export const FirebaseProvider: React.FC<FirebaseProviderProps> = ({
  children,
  firebaseApp,
  firestore,
  auth,
  rtdb,
}) => {
  const [userAuthState, setUserAuthState] = useState<UserAuthState>({
    user: null,
    isUserLoading: true,
    userError: null,
    isAuthReady: false, // Inicializado como false
  });

  // --- Auth State Listener ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
        setUserAuthState({ user: firebaseUser, isUserLoading: false, userError: null, isAuthReady: true }); // Define como pronto
        if (firebaseUser) {
            managePresence(rtdb, firebaseUser);
        }
      },(error) => {
        console.error("FirebaseProvider: onAuthStateChanged error:", error);
        setUserAuthState({ user: null, isUserLoading: false, userError: error, isAuthReady: true }); // Define como pronto mesmo em erro
      }
    );
    return () => unsubscribe();
  }, [auth, rtdb]);

  // --- Auth Actions ---
  const handleAuthAction = useCallback(async (userCredential: { user: User }) => {
    const user = userCredential.user;
    const userDocRef = doc(firestore, 'users', user.uid);
    const docSnap = await getDoc(userDocRef);

    if (docSnap.exists()) {
        await updateDoc(userDocRef, { lastLogin: firestoreServerTimestamp() });
    } else {
        await createUserInDb(firestore, user);
    }
    return userCredential;
  }, [firestore]);
  
  const signup = useCallback(async (email, password) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    return handleAuthAction(userCredential);
  }, [auth, handleAuthAction]);

  const login = useCallback(async (email, password) => {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      return handleAuthAction(userCredential);
  }, [auth, handleAuthAction]);

  const loginWithGoogle = useCallback(async () => {
    const userCredential = await signInWithPopup(auth, googleProvider);
    return handleAuthAction(userCredential);
  }, [auth, handleAuthAction]);

  const updateUserProfile = useCallback(async (updates: { displayName?: string; photoURL?: string }) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, updates);
      await setDoc(doc(firestore, 'users', auth.currentUser.uid), updates, { merge: true });
    } else {
        throw new Error("No user is signed in to update profile.");
    }
  }, [auth, firestore]);
  
  const logout = useCallback(() => signOut(auth), [auth]);

  // --- Memoized Context Value ---
  const contextValue = useMemo((): FirebaseServicesAndUser => ({
    firebaseApp,
    firestore,
    auth,
    rtdb,
    ...userAuthState,
    // Auth functions
    login,
    signup,
logout,
    loginWithGoogle,
    updateUserProfile,
  }), [
      firebaseApp, firestore, auth, rtdb, userAuthState,
      login, signup, logout, loginWithGoogle, updateUserProfile
  ]);

  return (
    <FirebaseContext.Provider value={contextValue}>
      <FirebaseErrorListener />
      {children}
    </FirebaseContext.Provider>
  );
};

// --- Main Hook ---
export const useFirebase = (): FirebaseServicesAndUser => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseProvider.');
  }
  return context;
};

// --- Utility Hooks ---
export function useMemoFirebase<T>(factory: () => T, deps: DependencyList): T {
  const memoized = useMemo(factory, deps);
  
  // Se o valor memoizado for nulo ou indefinido, retorne-o diretamente.
  if (memoized === null || memoized === undefined) {
    return memoized;
  }
  
  // Adiciona uma propriedade para ajudar na depuração, se necessário
  (memoized as any).__memo = true;
  return memoized;
}
