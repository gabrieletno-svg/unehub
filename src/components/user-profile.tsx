import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreHorizontal, User, LogOut } from 'lucide-react';

export function UserProfile() {
  return (
    <div className="flex w-full items-center gap-3">
      <Avatar className="h-9 w-9">
        <AvatarImage src="https://picsum.photos/seed/user-avatar/40/40" alt="Jane Doe" data-ai-hint="person face" />
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>
      <div className="flex-1 overflow-hidden group-data-[collapsible=icon]:hidden">
        <p className="truncate text-sm font-semibold text-sidebar-foreground">
          Jane Doe
        </p>
        <p className="truncate text-xs text-muted-foreground">
          jane.doe@example.com
        </p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 group-data-[collapsible=icon]:hidden"
          >
            <MoreHorizontal className="h-4 w-4" />
            <span className="sr-only">Menu do usuário</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Minha Conta</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>
            <User className="mr-2 h-4 w-4" />
            <span>Perfil</span>
          </DropdownMenuItem>
          <DropdownMenuItem>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Sair</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
