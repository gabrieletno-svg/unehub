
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
    // This effect handles redirection logic once authentication loading is complete.
    if (loading) {
      return; // Do nothing while auth state is resolving.
    }

    const isAuthPage = pathname === '/login' || pathname === '/signup';

    if (!currentUser && !isAuthPage) {
      // If no user is logged in and we are not on an auth page, redirect to login.
      router.push('/login');
    } else if (currentUser && isAuthPage) {
      // If a user is logged in and they are on an auth page, redirect to the homepage.
      router.push('/');
    }
  }, [currentUser, loading, pathname, router]);

  // While the initial authentication state is being determined, show a full-screen loader.
  // This is the primary guard against race conditions.
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';

  // If loading is finished and there's no user, and we are on an auth page,
  // render the login/signup page.
  if (!currentUser && isAuthPage) {
    return <>{children}</>;
  }

  // If loading is finished and there is a logged-in user, render the main app layout.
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
  
  // This is a fallback case for when loading is false, there is no user,
  // and we are NOT on an auth page. The useEffect above will handle redirection,
  // so we show a loader to prevent any flicker of content.
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
};
