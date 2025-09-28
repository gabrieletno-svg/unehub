import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from '@/components/theme-provider';
import { BottomBar } from '@/components/bottom-bar';
import { Header } from '@/components/header';
import { useState } from 'react';
import type { UserRole } from '@/lib/types';


export const metadata: Metadata = {
  title: 'My App',
  description: 'My App: productivity, AI and collaboration.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [userRole, setUserRole] = useState<UserRole>('employee');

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
          <Header userRole={userRole} setUserRole={setUserRole} />
          <div className="flex flex-col min-h-screen bg-background text-foreground pt-16 pb-20 md:pb-0">
            {React.cloneElement(children as React.ReactElement, { userRole, setUserRole })}
          </div>
          <BottomBar />
        </ThemeProvider>
        <Toaster />
      </body>
    </html>
  );
}

    