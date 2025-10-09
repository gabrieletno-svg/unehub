
'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import type { Conversation } from '@/lib/types';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useMemoFirebase } from '@/hooks/use-memo-firebase';

interface ConversationsContextType {
  conversations: Conversation[];
  isLoading: boolean;
  totalUnreadCount: number;
}

const ConversationsContext = createContext<ConversationsContextType | undefined>(undefined);

export function useConversationsContext() {
  const context = useContext(ConversationsContext);
  if (context === undefined) {
    throw new Error('useConversationsContext must be used within a ConversationsProvider');
  }
  return context;
}

export function ConversationsProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, db } = useAuth();

  const conversationsQuery = useMemoFirebase(() => {
    if (!currentUser?.uid || !db) return null;

    return query(
      collection(db, `users/${currentUser.uid}/conversations`),
      orderBy('lastMessageTimestamp', 'desc')
    );
  }, [currentUser?.uid, db]);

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

    