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
  Building,
  FileText,
  CheckCircle,
  Lightbulb,
  Plus,
  Circle,
  Bell,
  Target,
  Trash2,
  Calendar as CalendarIcon
} from 'lucide-react';
import Link from 'next/link';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import type { UserRole } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, addDoc, Timestamp, orderBy, deleteDoc, getDocs } from 'firebase/firestore';
import type { Task } from '@/app/tasks/page';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, startOfDay, endOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type AgendaItem = {
    id: string;
    uid: string;
    title: string;
    category: string;
    time: string;
    date: Timestamp;
    createdAt: Timestamp;
};

type Notification = {
    id: string;
    uid: string;
    message: string;
    href: string;
    read: boolean;
    createdAt: Timestamp;
};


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


const PrioritiesCard = ({ tasks, isLoading, onToggle }: { tasks: Task[], isLoading: boolean, onToggle: (id: string, currentStatus: 'done' | 'todo' | 'in-progress') => void }) => {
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
                            onClick={() => onToggle(task.id, task.column as 'done' | 'todo' | 'in-progress')}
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

const AgendaCard = ({ agendaItems, isLoading, onAdd, onDelete }: { agendaItems: AgendaItem[], isLoading: boolean, onAdd: (event: Omit<AgendaItem, 'id' | 'uid' | 'createdAt'>) => Promise<void>, onDelete: (id: string) => Promise<void> }) => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    const [newEventTitle, setNewEventTitle] = useState('');
    const [newEventTime, setNewEventTime] = useState('09:00');
    const [newEventCategory, setNewEventCategory] = useState('');
    const [newEventDate, setNewEventDate] = useState<Date | undefined>(new Date());
    const { toast } = useToast();

    const handleAddEvent = async () => {
        if (!newEventTitle || !newEventTime || !newEventDate) {
            toast({
                variant: 'destructive',
                title: 'Campos Obrigatórios',
                description: 'Título, data e hora são necessários.'
            });
            return;
        }

        const [hours, minutes] = newEventTime.split(':').map(Number);
        const finalDate = new Date(newEventDate);
        finalDate.setHours(hours, minutes);

        await onAdd({
            title: newEventTitle,
            time: newEventTime,
            date: Timestamp.fromDate(finalDate),
            category: newEventCategory || 'Geral',
        });
        
        resetAndCloseDialog();
    };

    const resetAndCloseDialog = () => {
        setNewEventTitle('');
        setNewEventTime('09:00');
        setNewEventCategory('');
        setNewEventDate(new Date());
        setIsDialogOpen(false);
    };

    return (
        <Card className="bg-card border-card">
            <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Agenda de Hoje</CardTitle>
                 <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                        <Button variant="outline" size="sm"><Plus className="w-4 h-4 mr-2"/> Adicionar</Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Adicionar Evento na Agenda</DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="event-title" className="text-right">Título</Label>
                                <Input id="event-title" value={newEventTitle} onChange={e => setNewEventTitle(e.target.value)} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="event-date" className="text-right">Data</Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            variant={"outline"}
                                            className={cn(
                                                "col-span-3 justify-start text-left font-normal",
                                                !newEventDate && "text-muted-foreground"
                                            )}
                                        >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {newEventDate ? format(newEventDate, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0">
                                        <Calendar
                                            mode="single"
                                            selected={newEventDate}
                                            onSelect={setNewEventDate}
                                            initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="event-time" className="text-right">Hora</Label>
                                <Input id="event-time" type="time" value={newEventTime} onChange={e => setNewEventTime(e.target.value)} className="col-span-3" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="event-category" className="text-right">Categoria</Label>
                                <Input id="event-category" value={newEventCategory} onChange={e => setNewEventCategory(e.target.value)} className="col-span-3" placeholder="Ex: Reunião, Pessoal"/>
                            </div>
                        </div>
                        <DialogFooter>
                            <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
                            <Button onClick={handleAddEvent}>Salvar</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent className="space-y-4">
                {isLoading ? <Skeleton className="h-20 w-full"/> : agendaItems.length === 0 ? (
                    <p className="text-center text-muted-foreground py-4">Nenhum evento para hoje.</p>
                ) : (
                    agendaItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center space-x-4 p-2 rounded-md hover:bg-accent group"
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
                        <Button variant="ghost" size="icon" className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => onDelete(item.id)}>
                            <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))
                )}
            </CardContent>
        </Card>
    );
}

const NotificationsCard = ({ notifications, isLoading, onNotificationClick }: { notifications: Notification[], isLoading: boolean, onNotificationClick: (notification: Notification) => Promise<void> }) => {
    return (
        <Card className="bg-card border-card">
            <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-3">
                    <Bell className="w-6 h-6 text-primary" />
                    <CardTitle>Notificações</CardTitle>
                </div>
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <div className="space-y-3">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="text-center text-muted-foreground py-4">Nenhuma notificação nova.</div>
                ) : (
                     <div className="space-y-2">
                        {notifications.map(notif => (
                            <div 
                                key={notif.id}
                                onClick={() => onNotificationClick(notif)}
                                className="flex items-start gap-3 p-3 rounded-lg cursor-pointer hover:bg-accent"
                            >
                                {!notif.read && <div className="w-2 h-2 mt-1.5 rounded-full bg-primary flex-shrink-0"></div>}
                                <p className={cn("text-sm", notif.read ? 'text-muted-foreground' : 'text-foreground')}>{notif.message}</p>
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>
         </Card>
    );
};

export default function HomePage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [currentDate, setCurrentDate] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('employee');
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  
  useEffect(() => {
    if (typeof window !== 'undefined') {
        const updateDate = () => {
            const now = new Date();
            const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
            setCurrentDate(now.toLocaleDateString('pt-BR', options));
        };
        updateDate();
    }
  }, []);

  const checkDailyAgendaNotification = useCallback(async (uid: string, agenda: AgendaItem[]) => {
      if (agenda.length === 0) return;

      const todayStr = new Date().toISOString().split('T')[0];
      const notificationKey = `dailyAgendaNotif_${uid}_${todayStr}`;

      if (localStorage.getItem(notificationKey)) {
        return;
      }

      try {
        const eventsCount = agenda.length;
        await addDoc(collection(db, "notifications"), {
          uid: uid,
          message: `Você tem ${eventsCount} evento${eventsCount > 1 ? 's' : ''} na sua agenda hoje. Dê uma olhada!`,
          href: "/",
          read: false,
          createdAt: Timestamp.now(),
        });
        localStorage.setItem(notificationKey, 'true');
      } catch (error) {
        console.error("Error in checkDailyAgendaNotification: ", error);
      }
    }, []);


  useEffect(() => {
    if (!currentUser) {
      setIsLoading(false);
      setTasks([]);
      setAgendaItems([]);
      setNotifications([]);
      return;
    }

    setIsLoading(true);

    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());

    const queries = {
      tasks: query(collection(db, 'tasks'), where('uid', '==', currentUser.uid)),
      agenda: query(
        collection(db, 'agenda'),
        where('uid', '==', currentUser.uid),
        where('date', '>=', todayStart),
        where('date', '<=', todayEnd),
        orderBy('date', 'asc')
      ),
      notifications: query(
        collection(db, 'notifications'),
        where('uid', '==', currentUser.uid),
        orderBy('createdAt', 'desc')
      ),
    };
    
    // Fast initial load for better UX
    const initialLoad = async () => {
        try {
            const [tasksSnap, agendaSnap, notificationsSnap] = await Promise.all([
                getDocs(queries.tasks),
                getDocs(queries.agenda),
                getDocs(queries.notifications),
            ]);

            const tasksData = tasksSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
            const agendaData = agendaSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as AgendaItem));
            const notificationsData = notificationsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));

            setTasks(tasksData);
            setAgendaItems(agendaData);
            setNotifications(notificationsData);
            
            checkDailyAgendaNotification(currentUser.uid, agendaData);

        } catch (error) {
            console.error("Error during initial data load:", error);
            toast({ variant: 'destructive', title: 'Erro ao carregar dados', description: 'Não foi possível buscar as informações iniciais.' });
        } finally {
            setIsLoading(false);
        }
    };

    initialLoad();

    // Set up real-time listeners
    const unsubscribes = [
      onSnapshot(queries.tasks, snapshot => {
        setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task)));
      }, (error) => console.error("Task listener error:", error)),
      onSnapshot(queries.agenda, snapshot => {
        const newAgendaData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AgendaItem));
        setAgendaItems(newAgendaData);
      }, (error) => console.error("Agenda listener error:", error)),
      onSnapshot(queries.notifications, snapshot => {
        setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification)));
      }, (error) => console.error("Notification listener error:", error)),
    ];

    // Cleanup listeners on component unmount
    return () => unsubscribes.forEach(unsub => unsub());
  }, [currentUser, checkDailyAgendaNotification, toast]);


  const completedTasks = useMemo(() => tasks.filter(t => t.column === 'done').length, [tasks]);
  const totalTasks = useMemo(() => tasks.length, [tasks]);
  const completionPercentage = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  const handleTaskToggle = useCallback(async (id: string, currentStatus: 'done' | 'todo' | 'in-progress') => {
    try {
        const taskRef = doc(db, 'tasks', id);
        const newStatus = currentStatus === 'done' ? 'todo' : 'done';
        await updateDoc(taskRef, { column: newStatus });
    } catch (error) {
        console.error("Error updating task status:", error);
        toast({ variant: 'destructive', title: 'Erro ao atualizar tarefa' });
    }
  }, [toast]);
  
    const handleAddAgendaEvent = useCallback(async (event: Omit<AgendaItem, 'id' | 'uid' | 'createdAt'>) => {
        if (!currentUser) return;
        try {
            await addDoc(collection(db, "agenda"), {
                ...event,
                uid: currentUser.uid,
                createdAt: Timestamp.now(),
            });
            toast({ title: 'Evento Adicionado!' });
        } catch (error) {
            console.error("Error adding event:", error);
            toast({ variant: 'destructive', title: 'Erro ao salvar evento' });
        }
    }, [currentUser, toast]);

    const handleDeleteAgendaEvent = useCallback(async (id: string) => {
        try {
            await deleteDoc(doc(db, "agenda", id));
            toast({ title: 'Evento removido.' });
        } catch (error) {
             toast({ variant: 'destructive', title: 'Erro ao remover evento' });
        }
    }, [toast]);

    const handleNotificationClick = useCallback(async (notification: Notification) => {
        try {
            const notifRef = doc(db, 'notifications', notification.id);
            await updateDoc(notifRef, { read: true });
            router.push(notification.href);
        } catch (error) {
            console.error("Error marking notification as read:", error);
            toast({ variant: 'destructive', title: 'Erro na notificação' });
        }
    }, [router, toast]);

  return (
    
    <main className="p-4 md:p-6 lg:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div>
              <h1 className="text-4xl font-bold leading-tight">Bem-vindo de volta!</h1>
              <p className="text-muted-foreground mt-2">{currentDate}</p>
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
            <NotificationsCard notifications={notifications} isLoading={isLoading} onNotificationClick={handleNotificationClick} />
            <AgendaCard agendaItems={agendaItems} isLoading={isLoading} onAdd={handleAddAgendaEvent} onDelete={handleDeleteAgendaEvent}/>
            <PrioritiesCard tasks={tasks} isLoading={isLoading} onToggle={handleTaskToggle} />
          </div>
        </div>
    </main>
  );
}
