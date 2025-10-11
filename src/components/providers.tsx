
'use client';

import { LanguageProvider } from '@/context/language-context';
import { MeetingProvider } from '@/context/meeting-context';
import { ThemeProvider } from '@/components/theme-provider';
import { UneaiChatProvider } from '@/context/uneai-chat-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      disableTransitionOnChange
    >
      <LanguageProvider>
        <MeetingProvider>
           <UneaiChatProvider>
                {children}
            </UneaiChatProvider>
        </MeetingProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
