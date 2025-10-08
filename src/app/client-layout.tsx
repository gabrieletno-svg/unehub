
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
    // Como o AuthProvider agora aguarda o 'loading' terminar, podemos ter certeza
    // de que aqui `loading` é false e `currentUser` está no seu estado final.
    if (loading) return;

    const isAuthPage = pathname === '/login' || pathname === '/signup';

    // Se não houver utilizador e não estivermos numa página de autenticação, redireciona para o login.
    if (!currentUser && !isAuthPage) {
      router.push('/login');
    }
    // Se houver um utilizador e estivermos numa página de autenticação, redireciona para a página inicial.
    else if (currentUser && isAuthPage) {
      router.push('/');
    }
  }, [currentUser, loading, pathname, router]);

  // Este loader agora atua como uma proteção para o breve momento entre o estado de autenticação
  // ser resolvido e o useEffect redirecionar o utilizador.
  // A verificação `loading` aqui é uma salvaguarda adicional.
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';
  
  // Se estivermos numa página de autenticação (e não autenticado), renderiza a página.
  if (!currentUser && isAuthPage) {
    return <>{children}</>;
  }

  // Se não estivermos numa página de autenticação e não houver utilizador, renderiza o loader
  // enquanto o useEffect acima se prepara para redirecionar.
  if (!currentUser && !isAuthPage) {
     return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Se o carregamento estiver concluído e houver um utilizador, renderiza o layout principal da aplicação.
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
  
  // Caso de fallback, não deve ser alcançado se a lógica estiver correta.
  return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
};
