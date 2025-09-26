'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Briefcase,
  CheckSquare,
  BarChart3,
  Users,
  Settings,
} from 'lucide-react';
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const navItems: NavItem[] = [
  { href: '#', label: 'Dashboard', icon: LayoutDashboard },
  { href: '#', label: 'Projetos', icon: Briefcase },
  { href: '#', label: 'Minhas Tarefas', icon: CheckSquare },
  { href: '#', label: 'Relatórios', icon: BarChart3 },
  { href: '#', label: 'Equipes', icon: Users },
  { href: '#', label: 'Configurações', icon: Settings },
];

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <SidebarMenu>
      {navItems.map((item) => (
        <SidebarMenuItem key={item.label}>
          <SidebarMenuButton
            asChild
            // This logic is for demonstration. In a real app, you'd compare item.href with pathname.
            // Since all hrefs are '#', we'll make 'Dashboard' active.
            isActive={item.label === 'Dashboard'}
            tooltip={{ children: item.label, side: 'right', align: 'center' }}
          >
            <Link href={item.href}>
              <item.icon />
              <span className="group-data-[collapsible=icon]:hidden">
                {item.label}
              </span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}
