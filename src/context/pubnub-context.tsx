
'use client';

import React, { createContext, useContext, useMemo } from 'react';
import PubNub from 'pubnub';
import { PubNubProvider as PubNubReactProvider } from 'pubnub-react';
import { useAuth } from './auth-context';

// O tipo é relaxado para permitir `null` durante a inicialização/logout
const PubNubContext = createContext<{ pubnub: PubNub | null } | undefined>(undefined);

export function usePubNub() {
  const context = useContext(PubNubContext);
  if (context === undefined) {
    throw new Error('usePubNub must be used within a PubNubProvider');
  }
  // Retorna o objeto pubnub, que pode ser null se o utilizador não estiver logado.
  // Os hooks que o consomem devem lidar com este caso.
  return context.pubnub;
}

export function PubNubProvider({ children }: { children: React.ReactNode }) {
    const { currentUser } = useAuth();

    const pubnub = useMemo(() => {
        // Apenas inicializa a PubNub se houver um utilizador e as chaves estiverem presentes.
        if (!currentUser || !process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY || !process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY) {
            return null;
        }

        return new PubNub({
            publishKey: process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY,
            subscribeKey: process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY,
            uuid: currentUser.uid,
        });
    }, [currentUser]);

    // Se o cliente PubNub não foi inicializado (sem utilizador logado),
    // ainda fornecemos o contexto com um valor `null` para evitar que os hooks falhem.
    if (!pubnub) {
        return (
            <PubNubContext.Provider value={{ pubnub: null }}>
                {children}
            </PubNubContext.Provider>
        );
    }

    // Se o cliente PubNub EXISTE, envolvemos os filhos no provedor oficial da pubnub-react
    // e no nosso próprio provedor de contexto.
    return (
        <PubNubReactProvider client={pubnub}>
            <PubNubContext.Provider value={{ pubnub }}>
                {children}
            </PubNubContext.Provider>
        </PubNubReactProvider>
    );
}
