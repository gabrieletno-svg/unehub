
'use client';

import React, { createContext, useContext, useMemo } from 'react';
import PubNub from 'pubnub';
import { PubNubProvider as PubNubReactProvider } from 'pubnub-react';
import { useAuth } from './auth-context';

interface PubNubContextType {
    pubnub: PubNub | null;
}

const PubNubContext = createContext<PubNubContextType | undefined>(undefined);

export function usePubNub() {
  const context = useContext(PubNubContext);
  if (context === undefined) {
    throw new Error('usePubNub must be used within a PubNubProvider');
  }
  return context;
}

export function PubNubProvider({ children }: { children: React.ReactNode }) {
    const { currentUser } = useAuth();

    const pubnub = useMemo(() => {
        if (!currentUser || !process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY || !process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY) {
            return null;
        }

        return new PubNub({
            publishKey: process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY,
            subscribeKey: process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY,
            uuid: currentUser.uid,
        });
    }, [currentUser]);


    if (!pubnub) {
        // Render children without the provider if pubnub is not initialized
        // This is important for the login/signup pages where currentUser is null
        return <>{children}</>;
    }

    return (
        <PubNubReactProvider client={pubnub}>
            <PubNubContext.Provider value={{ pubnub }}>
                {children}
            </PubNubContext.Provider>
        </PubNubReactProvider>
    );
}
