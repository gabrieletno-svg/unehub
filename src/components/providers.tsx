
'use client';

import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/context/auth-context';
import { LanguageProvider } from '@/context/language-context';
import { MeetingProvider } from '@/context/meeting-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      disableTransitionOnChange
    >
      <AuthProvider>
        <LanguageProvider>
          <MeetingProvider>
            {children}
          </MeetingProvider>
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
