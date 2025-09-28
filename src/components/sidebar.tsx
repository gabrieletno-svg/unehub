'use client';

import { cn } from '@/lib/utils';
import { Home, Video, FileText, CheckCircle, BrainCircuit, BotMessageSquare } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';

const navItems = [
  { href: '/', label: 'Inicial', icon: Home },
  { href: '/meetings', label: 'Reuniões', icon: Video },
  { href: '/notes', label: 'Notas', icon: FileText },
  { href: '/tasks', label: 'Tarefas', icon: CheckCircle },
  { href: '/uneai', label: 'UneAI', icon: BrainCircuit },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex fixed top-0 left-0 z-50 h-full">
      <TooltipProvider>
        <div className="flex flex-col items-center gap-4 px-2 sm:py-5 bg-background border-r">
          <Link
            href="#"
            className="group flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-full bg-primary text-lg font-semibold text-primary-foreground md:h-8 md:w-8 md:text-base"
          >
            <BotMessageSquare className="h-4 w-4 transition-all group-hover:scale-110" />
            <span className="sr-only">One Hub Replicator</span>
          </Link>

          {navItems.map(({ href, label, icon: Icon }) => (
            <Tooltip key={label}>
              <TooltipTrigger asChild>
                <Link
                  href={href}
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground md:h-8 md:w-8',
                    pathname === href ? 'bg-accent text-accent-foreground' : ''
                  )}
                >
                  <Icon className="h-5 w-5" />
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
