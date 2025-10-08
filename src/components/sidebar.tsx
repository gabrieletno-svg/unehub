
'use client';

import { cn } from '@/lib/utils';
import { Home, Video, FileText, CheckCircle, BrainCircuit, MessageSquare, Activity } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';
import { useChatNotifications } from '@/hooks/use-chat-notifications';

const navItems = [
  { href: '/', label: 'Inicial', icon: Home },
  { href: '/meetings', label: 'Reuniões', icon: Video },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
  { href: '/notes', label: 'Notas', icon: FileText },
  { href: '/tasks', label: 'Tarefas', icon: CheckCircle },
  { href: '/uneai', label: 'UneAI', icon: BrainCircuit },
];

export function Sidebar() {
  const pathname = usePathname();
  const { totalUnreadCount } = useChatNotifications();

  return (
    <aside className="hidden md:flex fixed top-0 left-0 z-50 h-full">
      <TooltipProvider>
        <div className="flex flex-col items-center gap-4 px-2 sm:py-5 bg-background border-r">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground mb-4"
          >
            <span className="font-bold text-lg text-foreground">UH</span>
            <span className="sr-only">UneHub</span>
          </Link>

          {navItems.map(({ href, label, icon: Icon }) => (
            <Tooltip key={label}>
              <TooltipTrigger asChild>
                <Link
                  href={href}
                  className={cn(
                    'relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground md:h-8 md:w-8',
                    (pathname.startsWith(href) && href !== '/') || pathname === href ? 'bg-accent text-accent-foreground' : ''
                  )}
                >
                  <Icon className="h-5 w-5" />
                   {label === 'Chat' && totalUnreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] text-destructive-foreground">
                      {totalUnreadCount > 9 ? '9+' : totalUnreadCount}
                    </span>
                  )}
                  <span className="sr-only">{label}</span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">{label}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      </TooltipProvider>
    </aside>
  );
}
