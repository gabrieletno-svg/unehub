
'use client';

import { useAuth } from '@/context/auth-context';
import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Sidebar } from '@/components/sidebar';
import { Header } from '@/components/header';
import { BottomBar } from '@/components/bottom-bar';
import { usePathname, useRouter } from 'next/navigation';
import { useMeeting } from '@/context/meeting-context';
import LiveKitVideoContainer from '@/components/livekit-video';
import { cn } from '@/lib/utils';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { currentUser, loading } = useAuth();
  const { isInMeeting, meetingDetails, leaveMeeting } = useMeeting();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    // Se o estado de autenticação ainda está a carregar, não fazemos nada.
    // O AuthProvider está a garantir que a app não renderiza ainda.
    if (loading) return;

    const isAuthPage = pathname === '/login' || pathname === '/signup';

    // Se não há utilizador e não estamos numa página de autenticação, redireciona para o login.
    if (!currentUser && !isAuthPage) {
      router.push('/login');
    }
    // Se há utilizador e estamos numa página de autenticação, redireciona para a página inicial.
    else if (currentUser && isAuthPage) {
      router.push('/');
    }
  }, [currentUser, loading, pathname, router]);

  // Enquanto o estado de autenticação está a ser verificado pelo useEffect,
  // ou se não há utilizador numa página protegida, mostra um loader.
  // Isto cobre o flash de conteúdo antes do redirecionamento.
  if (loading || (!currentUser && !(pathname === '/login' || pathname === '/signup'))) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';
  
  // Se estamos numa página de autenticação (e o loading terminou), renderiza a página.
  if (isAuthPage) {
    return <>{children}</>;
  }

  // Se o carregamento terminou e há um utilizador, renderiza o layout principal.
  if (currentUser) {
    if (isInMeeting && meetingDetails) {
      return (
          <LiveKitVideoContainer
            roomName={meetingDetails.roomName}
            userName={meetingDetails.userName}
            onLeave={leaveMeeting}
          />
      );
    }

    const isChatPage = pathname === '/chat';

    return (
      <div className={cn("flex min-h-screen w-full", isChatPage && "h-screen")}>
        <Sidebar />
        <div className={cn("flex flex-col w-full md:pl-20", isChatPage && "h-screen")}>
          <Header />
          <main className={cn(
              "flex flex-1 flex-col bg-background text-foreground pt-14",
              isChatPage ? "h-[calc(100vh_-_56px)]" : "pb-20 md:pb-0"
          )}>
            {children}
          </main>
          <BottomBar />
        </div>
      </div>
    );
  }
  
  // Caso de fallback, embora o primeiro `if` deva cobrir isto.
  return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
};
