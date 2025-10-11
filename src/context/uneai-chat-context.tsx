
'use client';

import type { ChatMessage } from '@/ai/types';
import React, { createContext, useState, useMemo, ReactNode, useCallback } from 'react';

interface UneaiChatContextType {
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  clearChat: () => void;
}

export const UneaiChatContext = createContext<UneaiChatContextType | undefined>(undefined);

export function UneaiChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  
  const clearChat = useCallback(() => {
    setMessages([]);
  }, []);

  const value = useMemo(() => ({
    messages,
    setMessages,
    clearChat,
  }), [messages, clearChat]);

  return (
    <UneaiChatContext.Provider value={value}>
      {children}
    </UneaiChatContext.Provider>
  );
}
