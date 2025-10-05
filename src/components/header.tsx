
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
import Image from 'next/image';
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


export function Header() {
    const { logout, currentUser } = useAuth();
    const { toast } = useToast();
    const router = useRouter();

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
        <header className="fixed top-0 left-0 z-40 w-full flex justify-between items-center px-4 py-2 border-b border-border bg-background/95 backdrop-blur-sm md:pl-24 md:py-3">
            <Link href="/" className="text-xl font-semibold text-foreground no-underline">
                <Image src="/logo.png" alt="UneHub Logo" width={70} height={24} className="object-contain" />
            </Link>
            <div className="flex items-center gap-1 md:gap-2">
                <LanguageSwitcher />
                <ThemeSwitcher />
                {currentUser && (
                    <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7 md:h-8 md:w-8">
                        <Menu className="h-4 w-4 md:h-4 md:w-4" />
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
