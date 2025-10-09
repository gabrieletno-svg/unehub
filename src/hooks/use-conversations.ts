"use client";

import { useMemo } from 'react';
import { ref, query, orderByChild, onValue } from 'firebase/database';
import { useAuth } from '@/context/auth-context';
import type { Conversation } from '@/lib/types';
import { useRTDBQuery } from './use-rtdb-query';

export function useConversations() {
  const { currentUser, rtdb } = useAuth();
  
  const conversationsQuery = useMemo(() => {
    if (!currentUser?.uid || !rtdb) return null;

    // Query to get the list of conversation metadata for the current user
    // Ordered by the timestamp of the last message to show recent chats first
    return query(
        ref(rtdb, `conversations/${currentUser.uid}`),
        orderByChild('lastMessageTimestamp')
    );

  }, [currentUser?.uid, rtdb]);

  const { data: conversationsData, isLoading } = useRTDBQuery<Record<string, Conversation>>(conversationsQuery);
  
  const conversations = useMemo(() => {
    if (!conversationsData) return [];
    // Convert the object of conversations into an array and sort descending
    return Object.values(conversationsData).sort((a, b) => (b.lastMessageTimestamp || 0) - (a.lastMessageTimestamp || 0));
  }, [conversationsData]);


  return { conversations, isLoading };
}
