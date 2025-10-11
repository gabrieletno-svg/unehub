
'use client';

import {
    Folder,
    LogOut,
    PlusSquare,
    Settings,
    User,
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
import { useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useContext } from 'react';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { UneaiChatContext } from '@/context/uneai-chat-context';


export function Header() {
    const { logout } = useAuth();
    const { user: currentUser } = useUser();
    const { toast } = useToast();
    const router = useRouter();
    const pathname = usePathname();
    const [isVisible, setIsVisible] = useState(true);
    const [lastScrollY, setLastScrollY] = useState(0);

    const uneaiChatContext = useContext(UneaiChatContext);
    const isUneaiPage = pathname === '/uneai';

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
                if (window.innerWidth < 768) {
                    if (window.scrollY > lastScrollY && window.scrollY > 50) { 
                        setIsVisible(false);
                    } else { 
                        setIsVisible(true);
                    }
                } else {
                    setIsVisible(true);
                }
                setLastScrollY(window.scrollY);
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('scroll', controlNavbar);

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
            <div className="flex items-center gap-4">
                <Link href="/" className="hidden md:block">
                    <Image src="/logo.png" alt="UneHub Logo" width="40" height="16" className="object-contain" priority />
                </Link>
                {isUneaiPage && uneaiChatContext && (
                    <Button variant="outline" size="sm" onClick={uneaiChatContext.clearChat}>
                        <PlusSquare className="w-4 h-4 mr-2" />
                        Nova Conversa
                    </Button>
                )}
            </div>
            <div className="flex items-center gap-2">
                <LanguageSwitcher />
                <ThemeSwitcher />
                {currentUser && (
                    <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                            <Avatar className='h-8 w-8'>
                                <AvatarImage src={currentUser.photoURL || undefined} alt={currentUser.displayName || "User"} />
                                <AvatarFallback><User className='h-4 w-4'/></AvatarFallback>
                            </Avatar>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                        <Link href="/profile">
                            <User className="mr-2 h-4 w-4" />
                            <span>Perfil</span>
                        </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                        <Link href="#">
                            <Folder className="mr-2 h-4 w-4" />
                            Projetos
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
