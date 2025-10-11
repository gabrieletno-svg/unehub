
'use client';

import { firebaseConfig } from '@/firebase/config';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';

// IMPORTANT: DO NOT MODIFY THIS FUNCTION
export function initializeFirebase() {
  if (!getApps().length) {
    let firebaseApp;
    try {
      firebaseApp = initializeApp(firebaseConfig);
    } catch (e) {
      // Este fallback é útil em alguns cenários de HMR (Hot Module Replacement)
      firebaseApp = getApp();
    }
    return getSdks(firebaseApp);
  }
  return getSdks(getApp());
}

export function getSdks(firebaseApp: FirebaseApp) {
  const auth = getAuth(firebaseApp);
  const firestore = getFirestore(firebaseApp);
  const rtdb = getDatabase(firebaseApp);
  const functions = getFunctions(firebaseApp, 'us-central1');

  // Conecta aos emuladores apenas em ambiente de desenvolvimento.
  // A variável de ambiente NEXT_PUBLIC_EMULATOR_ENABLED deve ser definida como 'true'
  // no ficheiro .env.local para ativar os emuladores.
  if (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_EMULATOR_ENABLED === 'true') {
    // Verifica se o código está a ser executado no navegador antes de tentar conectar
    if (typeof window !== 'undefined') {
        const emulatorHost = '127.0.0.1';
        
        // Garante que só conectamos uma vez para evitar avisos do Firebase
        // @ts-ignore - A propriedade _emulator é uma forma interna de verificar
        if (!auth.emulatorConfig) {
            connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
        }
        // @ts-ignore
        if (!firestore._settings.host.includes(emulatorHost)) {
            connectFirestoreEmulator(firestore, emulatorHost, 8080);
        }
        // @ts-ignore
        if (!rtdb.INTERNAL.repo.repoInfo_.host.includes(emulatorHost)) {
            connectDatabaseEmulator(rtdb, emulatorHost, 9000);
        }
        // @ts-ignore
        if (!functions.emulatorOrigin) {
            connectFunctionsEmulator(functions, emulatorHost, 5001);
        }
    }
  }

  return {
    firebaseApp,
    auth,
    firestore,
    rtdb,
    functions,
  };
}

export * from './provider';
export * from './client-provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './errors';
export * from './error-emitter';
export { useUser } from './auth/use-user';

    