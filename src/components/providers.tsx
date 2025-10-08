
'use client';

import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/context/auth-context';
import { LanguageProvider } from '@/context/language-context';
import { MeetingProvider } from '@/context/meeting-context';
import { PubNubProvider } from '@/context/pubnub-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      disableTransitionOnChange
    >
      <AuthProvider>
        <PubNubProvider>
          <LanguageProvider>
            <MeetingProvider>
              {children}
            </MeetingProvider>
          </LanguageProvider>
        </PubNubProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
