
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
  const { currentUser, loading: isAuthLoading } = useAuth();
  const { isInMeeting, meetingDetails, leaveMeeting } = useMeeting();
  const pathname = usePathname();
  const router = useRouter();

  const isLoading = isAuthLoading;

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const isAuthPage = pathname === '/login' || pathname === '/signup';

    if (!currentUser && !isAuthPage) {
      router.push('/login');
    } else if (currentUser && isAuthPage) {
      router.push('/');
    }
  }, [currentUser, isLoading, pathname, router]);

  // Se a página de chat estiver ativa, renderize apenas o seu conteúdo
  // para permitir que a própria página controle todo o layout da tela.
  if (pathname === '/chat') {
    if (isAuthLoading) {
      return (
        <div className="flex h-screen w-full items-center justify-center bg-gray-50">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      );
    }
    return <>{children}</>;
  }


  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';

  if (!currentUser && isAuthPage) {
    return <>{children}</>;
  }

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
  
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
};

    