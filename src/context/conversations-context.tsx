
'use client';

import React, { createContext, useMemo } from 'react';
import { collection, query, orderBy } from 'firebase/firestore';
import type { Conversation } from '@/lib/types';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useMemoFirebase, useUser, useFirebase } from '@/firebase';

interface ConversationsContextType {
  conversations: Conversation[];
  isLoading: boolean;
  totalUnreadCount: number;
}

export const ConversationsContext = createContext<ConversationsContextType | undefined>(undefined);

export function ConversationsProvider({ children }: { children: React.ReactNode }) {
  const { user: currentUser, isAuthReady } = useUser();
  const { firestore: db } = useFirebase();

  const conversationsQuery = useMemoFirebase(() => {
    // Bloqueia a execução se o Firebase não estiver pronto ou não houver utilizador
    if (!isAuthReady || !currentUser?.uid || !db) return null;

    return query(
      collection(db, `users/${currentUser.uid}/conversations`),
      orderBy('lastMessageTimestamp', 'desc')
    );
  }, [isAuthReady, currentUser?.uid, db]);

  const { data, isLoading } = useFirestoreQuery<Conversation>(conversationsQuery);

  const conversations = useMemo(() => data || [], [data]);

  const totalUnreadCount = useMemo(() => {
    return conversations.reduce((acc, convo) => acc + (convo.unreadCount || 0), 0);
  }, [conversations]);

  const value = useMemo(() => ({
    conversations,
    isLoading,
    totalUnreadCount,
  }), [conversations, isLoading, totalUnreadCount]);

  return (
    <ConversationsContext.Provider value={value}>
      {children}
    </ConversationsContext.Provider>
  );
}
