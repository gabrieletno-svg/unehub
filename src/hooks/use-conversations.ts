
"use client";

import { useContext } from 'react';
import { ConversationsContext, useConversationsContext } from '@/context/conversations-context';

// This hook is now a simple wrapper around the context
export function useConversations() {
  return useConversationsContext();
}

    