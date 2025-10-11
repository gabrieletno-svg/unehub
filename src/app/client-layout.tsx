
'use client';

import { useFirebase } from '@/firebase';
import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Sidebar } from '@/components/sidebar';
import { Header } from '@/components/header';
import { BottomBar } from '@/components/bottom-bar';
import { usePathname, useRouter } from 'next/navigation';
import { useMeeting } from '@/context/meeting-context';
import LiveKitVideoContainer from '@/components/livekit-video';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { user: currentUser, isUserLoading: isAuthLoading, isAuthReady } = useFirebase();
  const { isInMeeting, meetingDetails, leaveMeeting } = useMeeting();
  const pathname = usePathname();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    // Aguarda até que o estado de autenticação esteja pronto e verificado
    if (!isAuthReady) {
      return; 
    }

    const isAuthPage = pathname === '/login' || pathname === '/signup' || pathname === '/policy';

    if (!currentUser && !isAuthPage) {
      router.push('/login');
    } else if (currentUser && isAuthPage) {
      router.push('/');
    }
  }, [currentUser, isAuthReady, pathname, router]);

  // Enquanto a autenticação está a ser verificada (primeira vez), mostra o loader principal
  if (!isAuthReady || !isClient) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  const isAuthPage = pathname === '/login' || pathname === '/signup' || pathname === '/policy';

  // Se o utilizador não está logado e está numa página de autenticação, mostra a página
  if (!currentUser && isAuthPage) {
    return <>{children}</>;
  }

  // Se o utilizador está logado, entra no fluxo principal da aplicação
  if (currentUser) {
    // A verificação da reunião só acontece no cliente para evitar erros de hidratação
    if (isClient && isInMeeting && meetingDetails) {
      return (
          <LiveKitVideoContainer
            roomName={meetingDetails.roomName}
            userName={meetingDetails.userName}
            onLeave={leaveMeeting}
          />
      );
    }

    // Layout principal da aplicação
    return (
      <div className="flex min-h-screen w-full">
        <Sidebar />
        <div className="flex flex-col w-full md:pl-20">
          <Header />
          <main className="flex flex-1 flex-col bg-background text-foreground pt-14 pb-20 md:pb-0">
            {children}
          </main>
          <BottomBar />
        </div>
      </div>
    );
  }
  
  // Fallback final, caso o utilizador não esteja logado e não esteja numa página de autenticação (redirecionamento iminente)
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
};
