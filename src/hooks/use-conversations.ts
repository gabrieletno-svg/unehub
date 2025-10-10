
"use client";

import { useContext } from 'react';
import { useConversationsContext } from '@/context/conversations-context';

export function useConversations() {
  return useConversationsContext();
}
