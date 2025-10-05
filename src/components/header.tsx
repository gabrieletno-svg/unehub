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
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';


export function Header() {
    const { logout, currentUser } = useAuth();
    const { toast } = useToast();
    const router = useRouter();
    const [isVisible, setIsVisible] = useState(true);
    const [lastScrollY, setLastScrollY] = useState(0);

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

    useEffect(() => {
        const controlNavbar = () => {
            if (typeof window !== 'undefined') {
                // Esconde a barra apenas em dispositivos móveis
                if (window.innerWidth < 768) {
                    if (window.scrollY > lastScrollY && window.scrollY > 50) { // scrolling down
                        setIsVisible(false);
                    } else { // scrolling up
                        setIsVisible(true);
                    }
                } else {
                    setIsVisible(true); // Sempre visível em desktop
                }
                setLastScrollY(window.scrollY);
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('scroll', controlNavbar);

            // cleanup function
            return () => {
                window.removeEventListener('scroll', controlNavbar);
            };
        }
    }, [lastScrollY]);


    return (
        <header 
            className={cn(
                "fixed top-0 left-0 z-40 flex h-14 w-full items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm md:pl-24 transition-transform duration-300 ease-in-out",
                isVisible ? "translate-y-0" : "-translate-y-full"
            )}
        >
            <Link href="/">
                <Image src="/logo.png" alt="UneHub Logo" width="40" height="16" className="object-contain" priority />
            </Link>
            <div className="flex items-center gap-2">
                <LanguageSwitcher />
                <ThemeSwitcher />
                {currentUser && (
                    <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="w-9 h-9">
                          <Menu className="h-5 w-5" />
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
