'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  BrainCircuit,
  Calendar,
  CheckCircle,
  Folder,
  Home as HomeIcon,
  LineChart,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Users,
  Video,
  ChevronRight,
  Zap,
  Target,
  Briefcase,
  Phone,
  Circle,
  BarChart,
  ClipboardList,
  Building,
} from 'lucide-react';
import { ThemeSwitcher } from '@/components/theme-switcher';
import Image from 'next/image';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import Link from 'next/link';
import { Separator } from '@/components/ui/separator';
import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

type UserRole = 'manager' | 'employee';

const agendaItems = [
  {
    time: '09:00',
    title: 'Reunião de Planejamento',
    category: 'Reunião',
  },
  {
    time: '11:30',
    title: 'Revisão de Projeto',
    category: 'Revisão',
  },
  {
    time: '14:00',
    title: 'Brainstorming IA',
    category: 'Criativo',
  },
  {
    time: '16:00',
    title: 'Check-in da Equipe',
    category: 'Reunião',
  },
];

const initialPriorities = [
  {
    id: 1,
    icon: Target,
    text: 'Finalizar apresentação do projeto',
    completed: false,
  },
  {
    id: 2,
    icon: Briefcase,
    text: 'Revisar propostas da equipe de design',
    completed: true,
  },
  { id: 3, icon: Phone, text: 'Ligue com cliente às 15h', completed: false },
  {
    id: 4,
    icon: LineChart,
    text: 'Analisar métricas de desempenho',
    completed: false,
  },
];

const teamProjects = [
    { name: 'Dashboard de Vendas', progress: 75, status: 'Em Andamento' },
    { name: 'App Mobile OneHub', progress: 40, status: 'Iniciado' },
    { name: 'Website Institucional', progress: 95, status: 'Finalizando' },
    { name: 'Migração de Servidor', progress: 20, status: 'Atrasado' },
];
  
const myTasks = [
    { id: 'task-1', text: 'Desenvolver o componente de login', project: 'App Mobile OneHub' },
    { id: 'task-2', text: 'Corrigir bug na página de preços', project: 'Website Institucional' },
    { id: 'task-3', text: 'Preparar slides para a reunião de vendas', project: 'Dashboard de Vendas' },
];

const NavLink = ({
  href,
  icon,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) => (
  <Link
    href={href}
    className="flex items-center gap-3 rounded-md px-3 py-2 text-muted-foreground transition-all hover:bg-accent hover:text-accent-foreground"
  >
    {icon}
    {children}
  </Link>
);

const QuickActionButton = ({
  icon,
  title,
  description,
  href,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
}) => (
  <Button
    variant="outline"
    className="h-auto w-full justify-start p-4 bg-card border-primary/20 hover:bg-primary/10 hover:border-primary/50"
    asChild
  >
    <Link href={href}>
      <div className="flex items-center w-full">
        <div className="flex-shrink-0 mr-4">{icon}</div>
        <div className="flex-grow text-left">
          <p className="font-semibold text-card-foreground">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <ChevronRight className="h-5 w-5 text-muted-foreground ml-auto" />
      </div>
    </Link>
  </Button>
);

const ManagerDashboard = () => (
    <Card className="bg-card border-card">
        <CardHeader>
            <CardTitle>Visão Geral dos Projetos da Equipe</CardTitle>
            <CardDescription>Acompanhe o progresso dos projetos em andamento.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            {teamProjects.map((project, index) => (
                <div key={index} className="flex items-center space-x-4 p-2 rounded-md hover:bg-accent">
                    <BarChart className="w-6 h-6 text-primary" />
                    <div className="flex-grow">
                        <div className="flex justify-between items-baseline">
                            <p className="font-semibold">{project.name}</p>
                            <span className={cn("text-xs font-medium", project.status === 'Atrasado' ? 'text-destructive' : 'text-muted-foreground')}>{project.status}</span>
                        </div>
                        <div className="relative pt-1">
                            <div className="overflow-hidden h-2 mb-2 text-xs flex rounded bg-primary/20">
                                <div style={{ width: `${project.progress}%` }} className={cn("shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center", project.status === 'Atrasado' ? 'bg-destructive' : 'bg-primary')}></div>
                            </div>
                        </div>
                    </div>
                </div>
            ))}
        </CardContent>
    </Card>
);

const EmployeeDashboard = () => (
    <Card className="bg-card border-card">
        <CardHeader>
            <CardTitle>Minhas Tarefas</CardTitle>
            <CardDescription>Suas tarefas atribuídas nos projetos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
            {myTasks.map((task) => (
                <div key={task.id} className="flex items-center space-x-4 p-3 rounded-md bg-accent/50 hover:bg-accent">
                    <ClipboardList className="w-5 h-5 text-primary" />
                    <div className="flex-grow">
                        <p className="font-semibold text-sm">{task.text}</p>
                        <p className="text-xs text-muted-foreground">{task.project}</p>
                    </div>
                     <Button variant="ghost" size="sm">Ver</Button>
                </div>
            ))}
        </CardContent>
    </Card>
);


export default function HomePage() {
  const [priorities, setPriorities] = useState(initialPriorities);
  const [userRole, setUserRole] = useState<UserRole>('employee');


  const handlePriorityToggle = (id: number) => {
    setPriorities(
      priorities.map((p) =>
        p.id === id ? { ...p, completed: !p.completed } : p
      )
    );
  };

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="flex justify-between items-center p-4 border-b border-border">
        <div className="flex items-center gap-4">
          <svg
            width="40"
            height="40"
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop
                  offset="0%"
                  style={{ stopColor: '#41ae71', stopOpacity: 1 }}
                />
                <stop
                  offset="100%"
                  style={{ stopColor: '#044422', stopOpacity: 1 }}
                />
              </linearGradient>
            </defs>
            <rect width="100" height="100" rx="20" fill="url(#grad1)" />
            <text
              x="50%"
              y="50%"
              dominantBaseline="central"
              textAnchor="middle"
              fontSize="40"
              fontWeight="bold"
              fill="white"
            >
              OH
            </text>
          </svg>
          <nav className="hidden md:flex items-center gap-4 text-sm font-medium">
            <Link
              href="/"
              className="text-foreground transition-colors hover:text-foreground/80"
            >
              Início
            </Link>
            <Link
              href="/meetings"
              className="text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Reuniões
            </Link>
            <Link
              href="#"
              className="text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Projetos
            </Link>
            <Link
              href="#"
              className="text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Tarefas
            </Link>
            <Link
              href="#"
              className="text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Equipe
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
           <div className="flex items-center space-x-2">
                <Label htmlFor="role-switcher" className={cn("text-sm font-medium", userRole === 'employee' ? 'text-muted-foreground' : 'text-primary' )}>
                    Gestor
                </Label>
                <Switch
                    id="role-switcher"
                    checked={userRole === 'employee'}
                    onCheckedChange={(checked) => setUserRole(checked ? 'employee' : 'manager')}
                />
                <Label htmlFor="role-switcher" className={cn("text-sm font-medium", userRole === 'manager' ? 'text-muted-foreground' : 'text-primary' )}>
                    Colaborador
                </Label>
            </div>
           <Separator orientation="vertical" className="h-6 mx-2" />
          <ThemeSwitcher />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu className="h-6 w-6" />
                <span className="sr-only">Abrir menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader className="mb-4">
                <SheetTitle>OneHub</SheetTitle>
              </SheetHeader>
              <nav className="grid gap-2 text-lg font-medium">
                <NavLink href="/" icon={<HomeIcon className="h-5 w-5" />}>
                  Início
                </NavLink>
                 <NavLink href="/meetings" icon={<Video className="h-5 w-5" />}>
                  Reuniões
                </NavLink>
                <NavLink href="#" icon={<Folder className="h-5 w-5" />}>
                  Projetos
                </NavLink>
                <NavLink href="#" icon={<CheckCircle className="h-5 w-5" />}>
                  Tarefas
                </NavLink>
                <NavLink href="#" icon={<Users className="h-5 w-5" />}>
                  Equipe
                </NavLink>
                <Separator className="my-2" />
                <NavLink href="#" icon={<LineChart className="h-5 w-5" />}>
                  Análises
                </NavLink>
                <NavLink href="#" icon={<MessageSquare className="h-5 w-5" />}>
                  Comunidades
                </NavLink>
                <NavLink href="#" icon={<Settings className="h-5 w-5" />}>
                  Configurações
                </NavLink>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <main className="p-4 md:p-6 lg:p-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Agenda de Hoje</CardTitle>
                <CardDescription>Seus compromissos para hoje.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {agendaItems.map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center space-x-4 p-2 rounded-md hover:bg-accent"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-1 h-8 bg-primary rounded-full"></div>
                      <span className="text-sm font-medium text-muted-foreground w-12 text-center">
                        {item.time}
                      </span>
                    </div>
                    <div className="flex-grow">
                      <p className="font-semibold">{item.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {item.category}
                      </p>
                    </div>
                    <Button variant="link" className="text-muted-foreground">
                      Detalhes
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {userRole === 'manager' ? <ManagerDashboard /> : <EmployeeDashboard />}

          </div>

          <div className="space-y-6">
            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Ações Rápidas</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4">
                 <QuickActionButton
                  icon={ userRole === 'manager' ? <Building className="h-6 w-6 text-primary" /> : <Plus className="h-6 w-6 text-primary" />}
                  title={userRole === 'manager' ? "Novo Projeto" : "Nova Tarefa"}
                  description={userRole === 'manager' ? "Crie um novo projeto de equipe" : "Adicionar uma nova tarefa pessoal"}
                  href="#"
                />
                <QuickActionButton
                  icon={<Zap className="h-6 w-6 text-primary" />}
                  title="Reunião Rápida"
                  description="Iniciar reunião com IA"
                  href="/meetings"
                />
                <QuickActionButton
                  icon={<MessageSquare className="h-6 w-6 text-primary" />}
                  title="Chat da Equipe"
                  description="Conversar com a equipe"
                  href="#"
                />
                 <QuickActionButton
                  icon={<Target className="h-6 w-6 text-primary" />}
                  title={userRole === 'manager' ? "Definir Metas" : "Prioridades IA"}
                  description={userRole === 'manager' ? "Defina metas para sua equipe" : "Organizar prioridades com IA"}
                  href="#"
                />
              </CardContent>
            </Card>

            <Card className="bg-card border-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-2">
                  <Target className="w-6 h-6 text-primary" />
                  <CardTitle className="text-xl">Prioridades de Hoje</CardTitle>
                </div>
                <Button variant="link" className="text-primary">Ver Todas</Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {priorities.map((priority) => (
                  <div
                    key={priority.id}
                    onClick={() => handlePriorityToggle(priority.id)}
                    className={cn(
                      'flex items-center space-x-3 p-3 rounded-lg cursor-pointer transition-colors',
                      priority.completed
                        ? 'bg-primary/20 hover:bg-primary/30'
                        : 'bg-accent/50 hover:bg-accent'
                    )}
                  >
                    <priority.icon
                      className={cn(
                        'w-6 h-6 flex-shrink-0',
                        priority.completed ? 'text-primary' : 'text-muted-foreground'
                      )}
                    />
                    <p
                      className={cn(
                        'font-medium text-sm flex-grow',
                        priority.completed && 'line-through text-muted-foreground'
                      )}
                    >
                      {priority.text}
                    </p>
                    <div className="flex items-center justify-center w-6 h-6 rounded-full border-2 border-primary/50">
                      {priority.completed ? (
                         <CheckCircle className="w-5 h-5 text-primary" />
                      ) : (
                        <Circle className="w-3 h-3 text-transparent" />
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
