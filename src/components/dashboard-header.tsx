import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { ThemeSwitcher } from './theme-switcher';

export function DashboardHeader() {
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b bg-background/80 px-4 backdrop-blur-sm md:px-6">
      <div className="flex items-center gap-4">
        <SidebarTrigger className="md:hidden" />
        <h1 className="text-xl font-semibold md:text-2xl">Produtividade</h1>
      </div>
      <div className="flex items-center gap-2">
        <ThemeSwitcher />
        <Button>
          <Plus className="h-4 w-4" />
          Começar
        </Button>
      </div>
    </header>
  );
}
