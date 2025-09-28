'use client';

import {
    BotMessageSquare,
    Folder,
    LineChart,
    Menu,
    MessageSquare,
    Repeat,
    Settings,
    Users,
  } from 'lucide-react';
import { ThemeSwitcher } from '@/components/theme-switcher';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/language-switcher';
import type { UserRole } from '@/lib/types';
import { usePathname } from 'next/navigation';

interface HeaderProps {
    userRole?: UserRole;
    setUserRole?: (role: UserRole) => void;
}

export function Header({ userRole, setUserRole }: HeaderProps) {
    const pathname = usePathname();
    const isHomePage = pathname === '/';

    const toggleRole = () => {
        if (setUserRole && userRole) {
            setUserRole(userRole === 'manager' ? 'employee' : 'manager');
        }
    };

    return (
        <header className="fixed top-0 left-0 z-40 w-full flex justify-between items-center p-4 border-b border-border bg-background/95 backdrop-blur-sm md:pl-24">
            <Link
                href="#"
                className="group flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-full bg-primary text-lg font-semibold text-primary-foreground md:h-8 md:w-8 md:text-base"
            >
                <BotMessageSquare className="h-4 w-4 transition-all group-hover:scale-110" />
                <span className="sr-only">One Hub Replicator</span>
            </Link>
            <div className="flex items-center gap-2">
                <LanguageSwitcher />
                <ThemeSwitcher />
                <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                    <Menu className="h-6 w-6" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                    <Link href="#">
                        <Folder className="mr-2 h-4 w-4" />
                        Projetos
                    </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                    <Link href="#">
                        <Users className="mr-2 h-4 w-4" />
                        Equipe
                    </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                    <Link href="#">
                        <LineChart className="mr-2 h-4 w-4" />
                        Análises
                    </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                    <Link href="#">
                        <MessageSquare className="mr-2 h-4 w-4" />
                        Comunidades
                    </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {isHomePage && setUserRole && (
                      <DropdownMenuItem onClick={toggleRole}>
                          <Repeat className="mr-2 h-4 w-4" />
                          Mudar para {userRole === 'employee' ? 'Gestor' : 'Colaborador'}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem asChild>
                    <Link href="#">
                        <Settings className="mr-2 h-4 w-4" />
                        Configurações
                    </Link>
                    </DropdownMenuItem>
                </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </header>
    )
}
