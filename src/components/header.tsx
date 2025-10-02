
'use client';

import {
    Activity,
    Folder,
    LineChart,
    Menu,
    MessageSquare,
    Settings,
    Users,
    LogOut,
    Bell,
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
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { NotificationsCard } from '@/app/page';
import { useNotifications } from '@/hooks/use-notifications';

export function Header() {
    const { logout, currentUser } = useAuth();
    const { toast } = useToast();
    const router = useRouter();
    const { notifications } = useNotifications();
    const unreadCount = notifications.filter(n => !n.read).length;


    const handleLogout = async () => {
        try {
            await logout();
            router.push('/login');
            toast({
                title: 'Logout bem-sucedido',
                description: 'Você foi desconectado com segurança.',
            });
        } catch (error: any) {
            toast({
                variant: 'destructive',
                title: 'Erro ao Fazer Logout',
                description: error.message || 'Não foi possível fazer logout. Tente novamente.',
            });
        }
    };


    return (
        <header className="fixed top-0 left-0 z-40 w-full flex justify-between items-center p-4 border-b border-border bg-background/95 backdrop-blur-sm md:pl-24">
            <Link href="/">
                <img src="/logo.png" alt="Une Hub Logo" style={{ height: '32px', width: 'auto' }} />
            </Link>
            <div className="flex items-center gap-2">
                <Popover>
                    <PopoverTrigger asChild>
                         <Button variant="ghost" size="icon" className="relative">
                            <Bell className="h-6 w-6" />
                            {unreadCount > 0 && (
                                <span className="absolute top-1 right-1 flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                                </span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80" align="end">
                        <NotificationsCard />
                    </PopoverContent>
                </Popover>

                <LanguageSwitcher />
                <ThemeSwitcher />
                {currentUser && (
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
                        <DropdownMenuItem asChild>
                        <Link href="#">
                            <Settings className="mr-2 h-4 w-4" />
                            Configurações
                        </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                         <DropdownMenuItem onClick={handleLogout}>
                            <LogOut className="mr-2 h-4 w-4" />
                            Sair
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </header>
    )
}
