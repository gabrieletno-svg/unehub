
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
import { usePubNubContext } from '@/context/pubnub-context';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { currentUser, loading: isAuthLoading } = useAuth();
  const { isPubNubLoading } = usePubNubContext();
  const { isInMeeting, meetingDetails, leaveMeeting } = useMeeting();
  const pathname = usePathname();
  const router = useRouter();

  const isLoading = isAuthLoading || isPubNubLoading;

  useEffect(() => {
    // Este efeito lida com a lógica de redirecionamento quando o carregamento está concluído.
    if (isLoading) {
      return; // Não faz nada enquanto os serviços estão a ser resolvidos.
    }

    const isAuthPage = pathname === '/login' || pathname === '/signup';

    if (!currentUser && !isAuthPage) {
      // Se não houver utilizador logado e não estivermos numa página de autenticação, redireciona para o login.
      router.push('/login');
    } else if (currentUser && isAuthPage) {
      // Se houver um utilizador logado e ele estiver numa página de autenticação, redireciona para a página inicial.
      router.push('/');
    }
  }, [currentUser, isLoading, pathname, router]);

  // Enquanto o estado de autenticação ou PubNub está a ser determinado, mostra um carregador de ecrã inteiro.
  // Esta é a principal proteção contra "race conditions".
  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';

  // Se o carregamento terminou, não há utilizador e estamos numa página de autenticação,
  // renderiza a página de login/signup.
  if (!currentUser && isAuthPage) {
    return <>{children}</>;
  }

  // Se o carregamento terminou e há um utilizador logado, renderiza o layout principal da aplicação.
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
  
  // Este é um caso de fallback para quando o carregamento é falso, não há utilizador,
  // e NÃO estamos numa página de autenticação. O useEffect acima irá tratar do redirecionamento,
  // então mostramos um carregador para evitar qualquer cintilação de conteúdo.
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
};
