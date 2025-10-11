
'use client';

import { LanguageProvider } from '@/context/language-context';
import { MeetingProvider } from '@/context/meeting-context';
import { ThemeProvider } from '@/components/theme-provider';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { ConversationsProvider } from '@/context/conversations-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <FirebaseClientProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        disableTransitionOnChange
      >
        <LanguageProvider>
          <MeetingProvider>
            <ConversationsProvider>
              {children}
            </ConversationsProvider>
          </MeetingProvider>
        </LanguageProvider>
      </ThemeProvider>
    </FirebaseClientProvider>
  );
}
