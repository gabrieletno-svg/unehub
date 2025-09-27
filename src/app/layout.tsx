import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from '@/components/theme-provider';
import { BottomBar } from '@/components/bottom-bar';
import { useIsMobile } from '@/hooks/use-mobile';
import { MobileWrapper } from '@/components/mobile-wrapper';

export const metadata: Metadata = {
  title: 'My App',
  description: 'My App: productivity, AI and collaboration.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-body antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          disableTransitionOnChange
        >
          <div className="md:pb-0 pb-20">
            {children}
          </div>
          <MobileWrapper>
              <BottomBar />
          </MobileWrapper>
        </ThemeProvider>
      </body>
      <Toaster />
    </html>
  );
}
