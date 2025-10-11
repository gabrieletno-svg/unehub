
"use client";

import { useContext } from 'react';
import { ConversationsContext } from '@/context/conversations-context';

export function useConversations() {
  const context = useContext(ConversationsContext);
  if (context === undefined) {
    throw new Error('useConversations must be used within a ConversationsProvider');
  }
  return context;
}

    