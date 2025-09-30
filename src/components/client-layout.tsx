
'use client';

import { useAuth } from '@/context/auth-context';
import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Sidebar } from '@/components/sidebar';
import { Header } from '@/components/header';
import { BottomBar } from '@/components/bottom-bar';
import { usePathname, useRouter } from 'next/navigation';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { currentUser, loading } = useAuth();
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
  
  if (!currentUser) {
    // Render nothing or a loading indicator while redirecting
    return null;
  }

  const isMeetingsPage = pathname === '/meetings';

  if (isMeetingsPage) {
    return (
        <div className="flex flex-col h-screen w-full">
            {children}
        </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar />
      <div className="flex flex-col w-full md:pl-20">
        {!isMeetingsPage && <Header />}
        <main className={`flex flex-col flex-1 bg-background text-foreground pb-20 md:pb-0 ${!isMeetingsPage && 'pt-16'}`}>
          {children}
        </main>
        <BottomBar />
      </div>
    </div>
  );
};
