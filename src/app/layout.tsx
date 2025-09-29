
'use client';

import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from '@/components/theme-provider';
import { BottomBar } from '@/components/bottom-bar';
import React from 'react';
import { Sidebar } from '@/components/sidebar';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { Header } from '@/components/header';
import '@livekit/components-styles';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';


const AppContent = ({ children }: { children: React.ReactNode }) => {
  const { currentUser, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    // Não executa a lógica de redirecionamento enquanto o estado inicial não for resolvido.
    if (loading) return;

    const isAuthPage = pathname === '/login' || pathname === '/signup';

    // Se não há usuário logado e a página não é de autenticação, redireciona para o login.
    if (!currentUser && !isAuthPage) {
      router.push('/login');
    }
    // Se há um usuário logado e ele tenta acessar uma página de autenticação, redireciona para o início.
    if (currentUser && isAuthPage) {
      router.push('/');
    }
  }, [currentUser, loading, pathname, router]);

  // Exibe o loader em tela cheia APENAS na primeira carga do app,
  // enquanto o estado de autenticação do Firebase está sendo verificado.
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  const isAuthPage = pathname === '/login' || pathname === '/signup';

  // Se o usuário não está logado, só renderiza as páginas de autenticação.
  // Isso evita um flash de conteúdo protegido antes do redirecionamento.
  if (!currentUser && !isAuthPage) {
      return null; // ou um loader menor se preferir
  }
  
  // Renderiza apenas o filho (página de login/signup) se for uma página de autenticação.
  if (isAuthPage) {
      return <>{children}</>;
  }


  return (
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
  );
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
        <title>Une Hub</title>
      </head>
      <body className="font-body antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          disableTransitionOnChange
        >
          <AuthProvider>
            <AppContent>{children}</AppContent>
          </AuthProvider>
        </ThemeProvider>
        <Toaster />
      </body>
    </html>
  );
}
