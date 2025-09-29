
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
  ChevronRight,
  Zap,
  Target,
  Building,
  FileText,
  CheckCircle,
  Lightbulb,
  Plus,
  Circle,
  Bell,
  CalendarDays,
  Users,
  ClipboardList,
} from 'lucide-react';
import Link from 'next/link';
import React, { useState, useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import type { UserRole } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import type { Task } from '@/app/tasks/page';
import { Skeleton } from '@/components/ui/skeleton';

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

const notifications = [
    {
        id: 1,
        icon: Bell,
        title: 'Nova política home office',
        description: 'Flexibilidade total para trabalho remoto.',
        time: '2 h atrás',
        color: 'border-green-500',
        iconColor: 'text-green-500',
    },
    {
        id: 2,
        icon: CalendarDays,
        title: 'Reunião geral - Sexta 14h',
        description: 'Apresentação dos resultados do Q2.',
        time: '1 dia atrás',
        color: 'border-blue-500',
        iconColor: 'text-blue-500',
    },
    {
        id: 3,
        icon: Users,
        title: 'Novo membro da equipe',
        description: 'Patricia se juntou à equipe como UX Designer.',
        time: '2 dias atrás',
        color: 'border-purple-500',
        iconColor: 'text-purple-500',
    },
];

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

const ProjectCard = ({ name, progress, status }: { name: string, progress: number, status: string }) => (
    <div className="flex items-center space-x-4 p-2 rounded-md hover:bg-accent">
        <Building className="w-6 h-6 text-primary" />
        <div className="flex-grow">
            <div className="flex justify-between items-baseline">
                <p className="font-semibold">{name}</p>
                <span className={cn("text-xs font-medium", status === 'Atrasado' ? 'text-destructive' : 'text-muted-foreground')}>{status}</span>
            </div>
            <div className="relative pt-1">
                <div className="overflow-hidden h-2 mb-2 text-xs flex rounded bg-primary/20">
                    <div style={{ width: `${progress}%` }} className={cn("shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center", status === 'Atrasado' ? 'bg-destructive' : 'bg-primary')}></div>
                </div>
            </div>
        </div>
    </div>
);


const ManagerDashboard = ({ tasks, isLoading }: { tasks: Task[], isLoading: boolean }) => {
    const projects = useMemo(() => {
        if (isLoading || tasks.length === 0) return [];
        const projectsMap = tasks.reduce((acc, task) => {
            const project = task.tag || 'Sem Projeto';
            if (!acc[project]) {
                acc[project] = { total: 0, done: 0 };
            }
            acc[project].total++;
            if (task.column === 'done') {
                acc[project].done++;
            }
            return acc;
        }, {} as Record<string, { total: number; done: number }>);

        return Object.entries(projectsMap).map(([name, { total, done }]) => ({
            name,
            progress: total > 0 ? (done / total) * 100 : 0,
            status: 'Em Andamento'
        }));
    }, [tasks, isLoading]);

    return (
        <Card className="bg-card border-card">
            <CardHeader>
                <CardTitle>Visão Geral dos Projetos</CardTitle>
                <CardDescription>Progresso dos projetos baseado em tarefas concluídas.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {isLoading ? (
                    <div className="space-y-4">
                        <Skeleton className="h-14 w-full" />
                        <Skeleton className="h-14 w-full" />
                    </div>
                ) : projects.length === 0 ? (
                    <div className="text-center text-muted-foreground py-4">Nenhum projeto iniciado. Crie tarefas com tags para começar.</div>
                ) : (
                    projects.map((project) => (
                        <ProjectCard key={project.name} {...project} />
                    ))
                )}
            </CardContent>
        </Card>
    );
};


const EmployeeDashboard = ({ tasks, isLoading }: { tasks: Task[], isLoading: boolean }) => (
    <Card className="bg-card border-card">
        <CardHeader>
            <CardTitle>Minhas Tarefas Recentes</CardTitle>
            <CardDescription>Suas 3 tarefas mais recentes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
            {isLoading ? (
                 <div className="space-y-3">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                </div>
            ) : tasks.length === 0 ? (
                 <div className="text-center text-muted-foreground py-4">Nenhuma tarefa atribuída.</div>
            ) : (
                tasks.slice(0, 3).map((task) => (
                    <div key={task.id} className="flex items-center space-x-4 p-3 rounded-md bg-accent/50 hover:bg-accent">
                        <ClipboardList className="w-5 h-5 text-primary" />
                        <div className="flex-grow">
                            <p className="font-semibold text-sm">{task.title}</p>
                            <p className="text-xs text-muted-foreground">{task.tag}</p>
                        </div>
                        <Button variant="ghost" size="sm" asChild>
                            <Link href="/tasks">Ver</Link>
                        </Button>
                    </div>
                ))
            )}
        </CardContent>
    </Card>
);

const PrioritiesCard = ({ tasks, isLoading, onToggle }: { tasks: Task[], isLoading: boolean, onToggle: (id: string, currentStatus: 'done' | 'todo') => void }) => {
    const priorities = tasks.filter(t => t.column === 'todo' || t.column === 'in-progress');

    return (
        <Card className="bg-card border-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-2">
                    <Target className="w-6 h-6 text-primary" />
                    <CardTitle className="text-xl">Prioridades de Hoje</CardTitle>
                </div>
                <Button variant="link" className="text-primary" asChild><Link href="/tasks">Ver Todas</Link></Button>
            </CardHeader>
            <CardContent className="space-y-2">
                {isLoading ? (
                    <div className="space-y-2">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                    </div>
                ) : priorities.length === 0 ? (
                    <div className="text-center text-muted-foreground py-4">Nenhuma prioridade definida.</div>
                ) : (
                    priorities.slice(0, 4).map((task) => (
                        <div
                            key={task.id}
                            onClick={() => onToggle(task.id, task.column === 'done' ? 'todo' : 'done')}
                            className="flex items-center space-x-3 p-3 rounded-lg cursor-pointer transition-colors bg-accent/50 hover:bg-accent"
                        >
                            <Target
                                className={cn(
                                    'w-6 h-6 flex-shrink-0',
                                    task.column === 'done' ? 'text-primary' : 'text-muted-foreground'
                                )}
                            />
                            <p
                                className={cn(
                                    'font-medium text-sm flex-grow',
                                    task.column === 'done' && 'line-through text-muted-foreground'
                                )}
                            >
                                {task.title}
                            </p>
                            <div className="flex items-center justify-center w-6 h-6 rounded-full border-2 border-primary/50">
                                {task.column === 'done' ? (
                                    <CheckCircle className="w-5 h-5 text-primary" />
                                ) : (
                                    <Circle className="w-3 h-3 text-transparent" />
                                )}
                            </div>
                        </div>
                    ))
                )}
            </CardContent>
        </Card>
    );
};


export default function HomePage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('employee');
  const { currentUser } = useAuth();
  
  useEffect(() => {
    if (!currentUser) {
        setIsLoading(false);
        return;
    }
    
    setIsLoading(true);
    const q = query(collection(db, "tasks"), where("uid", "==", currentUser.uid));
    
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const userTasks = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
        setTasks(userTasks);
        setIsLoading(false);
    }, (error) => {
        console.error("Error fetching real-time tasks: ", error);
        setIsLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  const completedTasks = tasks.filter(t => t.column === 'done').length;
  const totalTasks = tasks.length;
  const completionPercentage = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;


  useEffect(() => {
    const updateDate = () => {
      const now = new Date();
      const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
      setCurrentDate(now.toLocaleDateString('pt-BR', options));
    };

    updateDate();
  }, []);

  const handleTaskToggle = async (id: string, newStatus: 'done' | 'todo') => {
    try {
        const taskRef = doc(db, 'tasks', id);
        await updateDoc(taskRef, { column: newStatus });
    } catch (error) {
        console.error("Error updating task status:", error);
        // O onSnapshot cuidará de reverter a UI em caso de falha,
        // então não precisamos de um estado `originalTasks` aqui.
    }
  };
  
  return (
    
    <main className="p-4 md:p-6 lg:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div>
              <h1 className="text-4xl font-bold leading-tight">Bem-vindo de volta!</h1>
              <p className="text-muted-foreground mt-2">{currentDate} • Vamos ser produtivos hoje</p>
            </div>
             <div className="text-right">
                {isLoading ? (
                    <Skeleton className="h-10 w-24 ml-auto" />
                ) : (
                    <p className="text-4xl font-bold text-primary">{completedTasks}/{totalTasks}</p>
                )}
                <p className="text-muted-foreground">tarefas concluídas</p>
            </div>
        </div>
        
        <Progress value={completionPercentage} className="h-2" />

         <div className="bg-accent/50 border-l-4 border-primary p-4 rounded-r-lg">
            <div className="flex items-center gap-3">
              <Lightbulb className="w-5 h-5 text-primary" />
              <h3 className="font-semibold text-card-foreground">Micro-coaching Diário</h3>
            </div>
            <p className="text-sm text-muted-foreground mt-2 ml-8">"Você está 20% mais produtivo esta semana! Tente usar a técnica Pomodoro para manter o foco nas próximas tarefas."</p>
        </div>


        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
             <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Ações Rápidas</CardTitle>
                <CardDescription>Atalhos para suas tarefas mais comuns.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <QuickActionButton
                  icon={ userRole === 'manager' ? <Building className="h-6 w-6 text-primary" /> : <Plus className="h-6 w-6 text-primary" />}
                  title={userRole === 'manager' ? "Novo Projeto" : "Nova Tarefa"}
                  description={userRole === 'manager' ? "Crie um novo projeto de equipe" : "Adicionar uma nova tarefa pessoal"}
                  href="/tasks"
                />
                <QuickActionButton
                  icon={<Zap className="h-6 w-6 text-primary" />}
                  title="Reunião Rápida"
                  description="Iniciar reunião com IA"
                  href="/meetings"
                />
                <QuickActionButton
                  icon={<FileText className="h-6 w-6 text-primary" />}
                  title="Nova Anotação"
                  description="Gravar ou digitar uma nova nota"
                  href="/notes"
                />
                 <QuickActionButton
                  icon={<BrainCircuit className="h-6 w-6 text-primary" />}
                  title="Consultar UneAI"
                  description="Interaja com seu assistente de IA"
                  href="/uneai"
                />
              </CardContent>
            </Card>

            <ManagerDashboard tasks={tasks} isLoading={isLoading} />

          </div>

          <div className="space-y-6">
             <Card className="bg-card border-card">
                <CardHeader className="flex flex-row items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Bell className="w-6 h-6 text-primary" />
                        <CardTitle>Notificações</CardTitle>
                    </div>
                    <div className="w-2 h-2 rounded-full bg-red-500"></div>
                </CardHeader>
                <CardContent className="space-y-4">
                    {notifications.map((item) => (
                    <div
                        key={item.id}
                        className={cn(
                        'flex items-start space-x-4 p-3 rounded-lg bg-card/50 border-l-4',
                        item.color
                        )}
                    >
                        <item.icon className={cn('w-5 h-5 mt-1 flex-shrink-0', item.iconColor)} />
                        <div className="flex-grow">
                        <p className="font-semibold text-sm">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{item.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">{item.time}</p>
                        </div>
                    </div>
                    ))}
                </CardContent>
             </Card>

            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Agenda de Hoje</CardTitle>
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
            
            <PrioritiesCard tasks={tasks} isLoading={isLoading} onToggle={handleTaskToggle} />
            
          </div>
        </div>
    </main>
  );
}

    