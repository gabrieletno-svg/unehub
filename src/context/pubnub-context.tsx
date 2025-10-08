
'use client';

import React, { createContext, useContext, useMemo, useState, useEffect } from 'react';
import PubNub from 'pubnub';
import { PubNubProvider as PubNubReactProvider } from 'pubnub-react';
import { useAuth } from './auth-context';

interface PubNubContextType {
  pubnub: PubNub | null;
  isPubNubLoading: boolean;
}

const PubNubContext = createContext<PubNubContextType | undefined>(undefined);

export function usePubNubContext() {
  const context = useContext(PubNubContext);
  if (context === undefined) {
    throw new Error('usePubNubContext must be used within a PubNubProvider');
  }
  return context;
}

export function PubNubProvider({ children }: { children: React.ReactNode }) {
    const { currentUser, loading: isAuthLoading } = useAuth();
    const [pubnub, setPubnub] = useState<PubNub | null>(null);
    const [isPubNubLoading, setIsPubNubLoading] = useState(true);

    useEffect(() => {
        // Não faz nada enquanto a autenticação ainda está a carregar
        if (isAuthLoading) {
            return;
        }

        // Se o utilizador estiver logado e as chaves existirem, inicializa o PubNub
        if (currentUser && process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY && process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY) {
           const pn = new PubNub({
                publishKey: process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY,
                subscribeKey: process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY,
                uuid: currentUser.uid,
            });
            
            const listener = {
                status: (statusEvent: PubNub.StatusEvent) => {
                    if (statusEvent.category === 'PNConnectedCategory') {
                        setPubnub(pn);
                        setIsPubNubLoading(false);
                    }
                }
            };
            pn.addListener(listener);
            pn.subscribe({ channels: ['connection-test'] }); // Apenas para acionar o evento de status
            
            return () => {
                pn.removeListener(listener);
                pn.unsubscribeAll();
                pn.stop();
            }

        } else {
            // Se não houver utilizador ou chaves, destrói a instância e para de carregar
            if (pubnub) {
                pubnub.destroy();
            }
            setPubnub(null);
            setIsPubNubLoading(false);
        }
    // O isAuthLoading garante que isto só corre depois da auth estar resolvida.
    // O currentUser?.uid garante que se o user mudar, a instância é recriada.
    }, [currentUser?.uid, isAuthLoading]);

    const value = useMemo(() => ({
        pubnub,
        isPubNubLoading,
    }), [pubnub, isPubNubLoading]);
    
    // Se a instância do PubNub existir, envolvemos no Provider oficial da pubnub-react
    if (pubnub) {
        return (
            <PubNubReactProvider client={pubnub}>
                <PubNubContext.Provider value={value}>
                    {children}
                </PubNubContext.Provider>
            </PubNubReactProvider>
        );
    }
    
    // Caso contrário, apenas fornecemos o nosso contexto com o cliente nulo
    return (
        <PubNubContext.Provider value={value}>
            {children}
        </PubNubContext.Provider>
    );
}
