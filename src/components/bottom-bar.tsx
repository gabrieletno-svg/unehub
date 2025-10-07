'use client';

import { cn } from '@/lib/utils';
import { Home, Video, FileText, CheckCircle, BrainCircuit, MessageSquare } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useIsMobile } from '@/hooks/use-mobile';


const navItems = [
  {
    href: '/',
    label: 'Inicial',
    icon: Home,
  },
  {
    href: '/meetings',
    label: 'Reuniões',
    icon: Video,
  },
  {
    href: '/chat',
    label: 'Chat',
    icon: MessageSquare,
  },
  {
    href: '/notes',
    label: 'Notas',
    icon: FileText,
  },
  {
    href: '/tasks',
    label: 'Tarefas',
    icon: CheckCircle,
  },
];

export function BottomBar() {
  const pathname = usePathname();
  const isMobile = useIsMobile();

  if (!isMobile) {
    return null;
  }

  // Hide bottom bar on UneAI page for better chat experience
  if (pathname === '/uneai') {
      return null;
  }


  return (
    <div className="fixed bottom-0 left-0 z-50 w-full h-16 bg-card border-t border-border md:hidden">
      <div className="grid h-full max-w-lg grid-cols-5 mx-auto font-medium">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className={cn(
                'inline-flex flex-col items-center justify-center px-5 hover:bg-accent group',
                pathname.startsWith(href) && href !== '/' || pathname === href ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            <Icon className="w-5 h-5 mb-1" />
            <span className="text-xs">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
