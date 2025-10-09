
'use client';

import { AuthProvider } from '@/context/auth-context';
import { LanguageProvider } from '@/context/language-context';
import { MeetingProvider } from '@/context/meeting-context';
import { ConversationsProvider } from '@/context/conversations-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <LanguageProvider>
        <MeetingProvider>
          <ConversationsProvider>
            {children}
          </ConversationsProvider>
        </MeetingProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}

    