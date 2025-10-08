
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
    // Não faz nada enquanto a autenticação está a carregar
    if (loading) return;

    const isAuthPage = pathname === '/login' || pathname === '/signup';

    // Se não há utilizador e não estamos numa página de autenticação, redireciona para o login
    if (!currentUser && !isAuthPage) {
      router.push('/login');
    }
    // Se há utilizador e estamos numa página de autenticação, redireciona para a página inicial
    if (currentUser && isAuthPage) {
      router.push('/');
    }
  }, [currentUser, loading, pathname, router]);

  // Enquanto o estado de autenticação está a ser verificado, mostra um loader em ecrã inteiro.
  // Esta é a principal correção para o erro "client is offline".
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';
  
  // Se o carregamento terminou e estamos numa página de autenticação, renderiza a página
  if (isAuthPage) {
    // Se não há utilizador, renderiza a página de login/signup
    // Se há, o useEffect irá redirecionar, mas podemos mostrar um loader para evitar piscar.
    return !currentUser ? <>{children}</> : (
       <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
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
  
  // Se o carregamento terminou, mas ainda não há utilizador numa página protegida,
  // o useEffect irá redirecionar. Mostra um loader enquanto isso acontece.
  return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
};
