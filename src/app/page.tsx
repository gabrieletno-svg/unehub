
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
  Calendar as CalendarIcon,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { useUser, useFirebase } from '@/firebase';
import { collection, doc, updateDoc, addDoc, Timestamp, deleteDoc } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

import type { Task, AgendaItem, Notification } from '@/lib/types';

import { useTaskStore } from '@/hooks/use-task-store';
import { useAgenda } from '@/hooks/use-agenda';
import { useNotifications } from '@/hooks/use-notifications';
import { getDailyCoaching } from '@/ai/flows/daily-coaching-flow';
import { useLanguage } from '@/context/language-context';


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

const PrioritiesCard = ({ tasks, isLoading }: { tasks: Task[], isLoading: boolean }) => {
    const { toast } = useToast();
    const { user: currentUser } = useUser();
    const { updateTaskStatus } = useTaskStore('default');

    const priorities = useMemo(() => {
        if (!currentUser) return [];
        // Filtra tarefas que não estão 'done' e estão atribuídas ao utilizador atual
        return tasks.filter(t => t.status !== 'done' && t.assignee === currentUser.displayName);
    }, [tasks, currentUser]);

    const handleToggle = useCallback(async (id: string, currentStatus: Task['status']) => {
        try {
            // A lógica de `updateTaskStatus` já alterna para o próximo estado
            await updateTaskStatus(id, currentStatus);
            toast({ title: "Estado da tarefa atualizado!" });
        } catch (error) {
            console.error("Error updating task status:", error);
            toast({ variant: 'destructive', title: 'Erro ao atualizar tarefa' });
        }
    }, [toast, updateTaskStatus]);

    return (
        <Card className="bg-card border-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-2">
                    <Target className="w-6 h-6 text-primary" />
                    <CardTitle className="text-xl">Prioridades de Hoje</CardTitle>
                </div>
                <Button variant="link" className="text-primary" asChild><Link href="/tasks">Ver Mural</Link></Button>
            </CardHeader>
            <CardContent className="space-y-2">
                {isLoading ? (
                    <div className="space-y-2">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                    </div>
                ) : priorities.length === 0 ? (
                    <div className="text-center text-muted-foreground py-4">Nenhuma tarefa prioritária atribuída a si.</div>
                ) : (
                    priorities.slice(0, 4).map((task) => (
                        <div
                            key={task.id}
                            onClick={() => handleToggle(task.id, task.status)}
                            className="flex items-center space-x-3 p-3 rounded-lg cursor-pointer transition-colors bg-accent/50 hover:bg-accent"
                        >
                             <div
                              className={cn('w-2 h-2 rounded-full flex-shrink-0', {
                                'bg-red-500': task.status === 'todo',
                                'bg-blue-500': task.status === 'in-progress',
                              })}
                            ></div>
                            <p className="font-medium text-sm flex-grow">{task.title}</p>
                            <div className="flex items-center justify-center w-6 h-6 rounded-full border-2 border-primary/50">
                                {task.status === 'done' ? (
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

const AgendaCard = () => {
    const { agendaItems, isLoading } = useAgenda();
    const { user: currentUser } = useUser();
    const { firestore: db } = useFirebase();
    const { toast } = useToast();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    
    const [newEventTitle, setNewEventTitle] = useState('');
    const [newEventTime, setNewEventTime] = useState('09:00');
    const [newEventCategory, setNewEventCategory] = useState('');
    const [newEventDate, setNewEventDate] = useState<Date | undefined>(new Date());
    
    const resetAndCloseDialog = useCallback(() => {
        setNewEventTitle('');
        setNewEventTime('09:00');
        setNewEventCategory('');
        setNewEventDate(new Date());
        setIsDialogOpen(false);
    }, []);

    const handleAddEvent = useCallback(async () => {
        if (!currentUser || !db) return;
        if (!newEventTitle.trim() || !newEventTime || !newEventDate) {
            toast({ variant: 'destructive', title: 'Campos Obrigatórios', description: 'Por favor, preencha o título, data e hora.' });
            return;
        }

        setIsSaving(true);
        const [hours, minutes] = newEventTime.split(':').map(Number);
        const finalDate = new Date(newEventDate);
        finalDate.setHours(hours, minutes);

        try {
            await addDoc(collection(db, "agenda"), {
                uid: currentUser.uid,
                title: newEventTitle.trim(),
                time: newEventTime,
                date: Timestamp.fromDate(finalDate),
                category: newEventCategory.trim() || 'Geral',
                createdAt: Timestamp.now(),
            });
            toast({ title: 'Evento Adicionado!' });
            resetAndCloseDialog();
        } catch (error) {
            console.error("Error saving event:", error);
            toast({ variant: 'destructive', title: 'Erro ao salvar evento' });
        } finally {
            setIsSaving(false);
        }
    }, [currentUser, db, newEventTitle, newEventTime, newEventDate, newEventCategory, toast, resetAndCloseDialog]);

    const handleDeleteEvent = useCallback(async (id: string) => {
        if (!db) return;
        try {
            await deleteDoc(doc(db, "agenda", id));
            toast({ title: 'Evento removido.' });
        } catch (error) {
             console.error("Error deleting event:", error);
             toast({ variant: 'destructive', title: 'Erro ao remover evento' });
        }
    }, [db, toast]);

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
                                        <Calendar mode="single" selected={newEventDate} onSelect={setNewEventDate} initialFocus />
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
                            <DialogClose asChild><Button variant="ghost" disabled={isSaving}>Cancelar</Button></DialogClose>
                            <Button onClick={handleAddEvent} disabled={isSaving}>
                                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                {isSaving ? 'A Salvar...' : 'Salvar'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent className="space-y-4">
                {isLoading ? (
                    <div className="space-y-4">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                    </div>
                ) : agendaItems.length === 0 ? (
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
                        <Button variant="ghost" size="icon" className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => handleDeleteEvent(item.id)}>
                            <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))
                )}
            </CardContent>
        </Card>
    );
}

export const NotificationsCard = () => {
    const { notifications, isLoading } = useNotifications();
    const { firestore: db } = useFirebase();
    const router = useRouter();
    const { toast } = useToast();

    const handleNotificationClick = useCallback(async (notification: Notification) => {
        if (!db) return;
        try {
            if (!notification.read) {
                const notifRef = doc(db, 'notifications', notification.id);
                await updateDoc(notifRef, { read: true });
            }
            if (notification.href) {
                router.push(notification.href);
            }
        } catch (error) {
            console.error("Error handling notification click:", error);
            toast({ variant: 'destructive', title: 'Erro ao abrir notificação' });
        }
    }, [router, toast, db]);

    const recentNotifications = useMemo(() => {
        const twentyFourHoursAgo = new Date();
        twentyFourHoursAgo.setDate(twentyFourHoursAgo.getDate() - 1);
        return notifications.filter(n => n.createdAt.toDate() > twentyFourHoursAgo);
    }, [notifications]);

    return (
        <Card className="bg-card border-card">
            <CardHeader className="flex flex-row items-center justify-between p-4">
                <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-primary" />
                    <CardTitle className="text-base">Notificações Recentes</CardTitle>
                </div>
            </CardHeader>
            <CardContent className="p-2">
                {isLoading ? (
                    <div className="space-y-3 p-2">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                ) : recentNotifications.length === 0 ? (
                    <div className="text-center text-muted-foreground py-4 px-2 text-sm">Nenhuma notificação nova.</div>
                ) : (
                     <div className="space-y-1">
                        {recentNotifications.map(notif => (
                            <div 
                                key={notif.id}
                                onClick={() => handleNotificationClick(notif)}
                                className="flex items-start gap-3 p-2 rounded-lg cursor-pointer hover:bg-accent"
                            >
                                {!notif.read && <div className="w-2 h-2 mt-1.5 rounded-full bg-primary flex-shrink-0"></div>}
                                <p className={cn("text-sm", notif.read ? 'text-muted-foreground' : 'text-foreground', !notif.read && 'pl-0.5')}>{notif.message}</p>
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>
         </Card>
    );
};

export default function HomePage() {
  const [currentDate, setCurrentDate] = useState('');
  const [coachingQuote, setCoachingQuote] = useState('');
  const [isCoachingLoading, setIsCoachingLoading] = useState(true);
  const { tasks, isLoading: isLoadingTasks } = useTaskStore('default');
  const { agendaItems, isLoading: isLoadingAgenda } = useAgenda();
  const { createDailyAgendaNotification } = useNotifications();
  const { language } = useLanguage();

  useEffect(() => {
    if (typeof window !== 'undefined') {
        const updateDate = () => {
            const now = new Date();
            const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
            setCurrentDate(now.toLocaleDateString('pt-BR', options));
        };
        updateDate();

        const fetchOrGetCachedQuote = async () => {
          const today = new Date().toISOString().split('T')[0];
          const cacheKey = `dailyCoaching_${language}`;
          
          try {
            const cachedData = localStorage.getItem(cacheKey);
            if (cachedData) {
              const { date, quote } = JSON.parse(cachedData);
              if (date === today) {
                setCoachingQuote(quote);
                setIsCoachingLoading(false);
                return;
              }
            }
          } catch (e) {
            console.error("Failed to read from localStorage:", e);
          }
          
          setIsCoachingLoading(true);
          try {
            const result = await getDailyCoaching({ language });
            if (result.quote) {
              setCoachingQuote(result.quote);
              localStorage.setItem(cacheKey, JSON.stringify({ date: today, quote: result.quote }));
            }
          } catch (error) {
            console.error("Error fetching daily coaching quote:", error);
            setCoachingQuote('"A persistência é o caminho do êxito." - Charles Chaplin');
          } finally {
            setIsCoachingLoading(false);
          }
        };
        
        fetchOrGetCachedQuote();
    }
  }, [language]);

  useEffect(() => {
    if (!isLoadingAgenda) {
      createDailyAgendaNotification(agendaItems);
    }
  }, [isLoadingAgenda, agendaItems, createDailyAgendaNotification]);


  const { completedTasks, totalAssignedTasks, completionPercentage } = useMemo(() => {
    const taskArray = Object.values(tasks);
    const assignedTasks = taskArray.filter(t => t.assignee);
    const completed = assignedTasks.filter(t => t.status === 'done').length;
    const total = assignedTasks.length;
    const percentage = total > 0 ? (completed / total) * 100 : 0;
    return {
      completedTasks: completed,
      totalAssignedTasks: total,
      completionPercentage: percentage
    };
  }, [tasks]);
  
  return (
    
    <main className="p-4 md:p-6 lg:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div>
              <h1 className="text-4xl font-bold leading-tight">Bem-vindo de volta!</h1>
              <p className="text-muted-foreground mt-2">{currentDate}</p>
            </div>
             <div className="text-right">
                {isLoadingTasks ? (
                    <Skeleton className="h-10 w-24 ml-auto" />
                ) : (
                    <p className="text-4xl font-bold text-primary">{completedTasks}/{totalAssignedTasks}</p>
                )}
                <p className="text-muted-foreground">tarefas concluídas</p>
            </div>
        </div>
        
        {isLoadingTasks ? <Skeleton className="h-2 w-full" /> : <Progress value={completionPercentage} className="h-2" />}

         <div className="bg-accent/50 border-l-4 border-primary p-4 rounded-r-lg">
            <div className="flex items-center gap-3">
              <Lightbulb className="w-5 h-5 text-primary" />
              <h3 className="font-semibold text-card-foreground">Micro-coaching Diário</h3>
            </div>
            {isCoachingLoading ? (
              <Skeleton className="h-5 w-3/4 mt-2 ml-8" />
            ) : (
              <p className="text-sm text-muted-foreground mt-2 ml-8">{coachingQuote}</p>
            )}
        </div>


        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
             <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Ações Rápidas</CardTitle>
                <CardDescription>Atalhos para as suas tarefas mais comuns.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <QuickActionButton
                  icon={ <Building className="h-6 w-6 text-primary" />}
                  title={"Mural de Tarefas"}
                  description={"Aceder ao mural de projetos"}
                  href="/tasks"
                />
                <QuickActionButton
                  icon={<Zap className="h-6 w-6 text-primary" />}
                  title="Reunião"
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
                  title="UneAI"
                  description="Interaja com o seu assistente de IA"
                  href="/uneai"
                />
              </CardContent>
            </Card>

            <NotificationsCard />
            
          </div>

          <div className="space-y-6">
            <AgendaCard />
            <PrioritiesCard tasks={Object.values(tasks)} isLoading={isLoadingTasks} />
          </div>
        </div>
    </main>
  );
}

    