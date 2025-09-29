
import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from '@/components/theme-provider';
import { BottomBar } from '@/components/bottom-bar';
import React from 'react';
import { Sidebar } from '@/components/sidebar';
import { AuthProvider } from '@/context/auth-context';
import { Header } from '@/components/header';
import '@livekit/components-styles';

export const metadata: Metadata = {
  title: 'Une Hub',
  description: 'Une Hub: productivity, AI and collaboration.',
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
          <AuthProvider>
            <div className="flex min-h-screen w-full">
                <Sidebar />
                <div className="flex flex-col w-full md:pl-20">
                  <Header />
                  <main className="flex flex-col flex-1 bg-background text-foreground pb-20 md:pb-0 pt-16">
                    {children}
                  </main>
                  <BottomBar />
                </div>
            </div>
          </AuthProvider>
        </ThemeProvider>
        <Toaster />
      </body>
    </html>
  );
}

    