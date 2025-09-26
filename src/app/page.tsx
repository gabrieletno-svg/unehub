import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarInset,
  SidebarGroup,
} from '@/components/ui/sidebar';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import { Logo } from '@/components/logo';
import { SidebarNav } from '@/components/sidebar-nav';
import { UserProfile } from '@/components/user-profile';
import { DashboardHeader } from '@/components/dashboard-header';
import { DashboardCards } from '@/components/dashboard-cards';

export default function Home() {
  return (
    <SidebarProvider>
      <Sidebar variant="sidebar" collapsible="icon">
        <SidebarHeader>
          <div className="flex items-center gap-2">
            <Logo />
            <h1 className="text-lg font-bold text-sidebar-foreground group-data-[collapsible=icon]:hidden">
              OneHub
            </h1>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <div className="relative group-data-[collapsible=icon]:-ml-0.5">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Pesquisar..."
                className="pl-8 group-data-[collapsible=icon]:hidden"
              />
            </div>
          </SidebarGroup>
          <SidebarNav />
        </SidebarContent>
        <SidebarFooter>
          <UserProfile />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <DashboardHeader />
        <main>
          <DashboardCards />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
