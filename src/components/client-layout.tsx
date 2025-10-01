
'use client';

import { useAuth } from '@/context/auth-context';
import React, { useEffect, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { Sidebar } from '@/components/sidebar';
import { Header } from '@/components/header';
import { BottomBar } from '@/components/bottom-bar';
import { usePathname, useRouter } from 'next/navigation';
import { useMeeting } from '@/context/meeting-context';

const LiveKitVideo = React.lazy(() => import('@/components/livekit-video'));

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { currentUser, loading } = useAuth();
  const { isInMeeting, meetingDetails, leaveMeeting } = useMeeting();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const isAuthPage = pathname === '/login' || pathname === '/signup';

    if (!currentUser && !isAuthPage) {
      router.push('/login');
    }
    if (currentUser && isAuthPage) {
      router.push('/');
    }
  }, [currentUser, loading, pathname, router]);

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';
  
  if (isAuthPage) {
    return <>{children}</>;
  }

  if (isInMeeting && meetingDetails) {
    return (
       <Suspense fallback={
        <div className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">A carregar a sala de reunião...</p>
        </div>
      }>
        <LiveKitVideo
          roomName={meetingDetails.roomName}
          userName={meetingDetails.userName}
          onLeave={leaveMeeting}
        />
      </Suspense>
    );
  }

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar />
      <div className="flex flex-col w-full md:pl-20">
        <Header />
        <main className="flex flex-1 flex-col bg-background text-foreground pt-16 pb-20 md:pb-0">
          {children}
        </main>
        <BottomBar />
      </div>
    </div>
  );
};
