
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, MoreHorizontal, Trash2, Plus, ListTodo, Activity, CheckCircle, UserPlus, File, GripVertical } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/auth-context';
import { collection, doc, updateDoc, deleteDoc, Timestamp, addDoc, arrayUnion, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarPicker } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { useTaskStore } from '@/hooks/use-task-store';
import type { Task, ColumnId, Column, ChecklistItem, ActivityLog } from '@/lib/types';
import { Progress } from '@/components/ui/progress';
import { format, isPast } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';


const initialColumns: Omit<Column, 'tasks'>[] = [
  { id: 'todo', title: 'A Fazer' },
  { id: 'in-progress', title: 'Em Progresso' },
  { id: 'done', title: 'Concluído' },
];

const tagColors: {[key: string]: string} = {
    'marketing': 'bg-orange-400/20 text-orange-500 border-orange-400/30',
    'desenvolvimento': 'bg-blue-400/20 text-blue-500 border-blue-400/30',
    'design': 'bg-purple-400/20 text-purple-500 border-purple-400/30',
    'legal': 'bg-green-400/20 text-green-500 border-green-400/30',
    'produção': 'bg-pink-400/20 text-pink-500 border-pink-400/30',
    'vendas': 'bg-indigo-400/20 text-indigo-500 border-indigo-400/30',
}

const TaskCard = ({ task, onOpenDetail }: { task: Task, onOpenDetail: (task: Task) => void }) => {
  const { currentUser } = useAuth();
  const checklistProgress = useMemo(() => {
    if (!task.checklist || task.checklist.length === 0) return 0;
    const completed = task.checklist.filter(item => item.completed).length;
    return (completed / task.checklist.length) * 100;
  }, [task.checklist]);

  const dueDate = task.dueDate ? task.dueDate.toDate() : null;
  const isOverdue = dueDate && isPast(dueDate) && task.column !== 'done';

  return (
    
        <Card 
            className="mb-3 bg-card p-3 rounded-lg border-border/60 hover:shadow-lg transition-shadow duration-200 cursor-pointer group"
            onClick={() => onOpenDetail(task)}
        >
            <CardContent className="p-0">
                {task.tag && <Badge variant="secondary" className={cn('text-xs font-semibold mb-2 capitalize', tagColors[task.tag.toLowerCase()] || 'bg-gray-400/20 text-gray-500 border-gray-400/30')}>{task.tag}</Badge>}
                <p className="font-medium text-card-foreground text-sm mb-3">{task.title}</p>
                
                <div className="flex justify-between items-center text-xs text-muted-foreground">
                    <div className="flex items-center gap-4">
                        {dueDate && 
                            <div className={cn("flex items-center gap-1.5 rounded-sm px-1.5 py-0.5", isOverdue ? "text-destructive font-bold bg-destructive/10" : "text-muted-foreground")}>
                                <Calendar className="w-3.5 h-3.5" />
                                <span>{format(dueDate, "dd MMM", { locale: ptBR })}</span>
                            </div>
                        }
                        {task.checklist && task.checklist.length > 0 && (
                            <div className="flex items-center gap-1.5">
                                <ListTodo className="w-3.5 h-3.5" />
                                <span>{task.checklist.filter(i => i.completed).length}/{task.checklist.length}</span>
                            </div>
                        )}
                    </div>
                    
                     {task.assignee && <Avatar className="h-6 w-6">
                        {/* A foto do responsável viria aqui se estivesse disponível */}
                        <AvatarFallback className='text-xs'>{task.assignee.charAt(0)}</AvatarFallback>
                    </Avatar>}
                </div>
            </CardContent>
        </Card>
  );
};


const TaskDetailDialog = ({ task, isOpen, onClose, onUpdate, onDelete }: { task: Task | null; isOpen: boolean; onClose: () => void; onUpdate: (taskId: string, updates: Partial<Task>, activityLog?: ActivityLog) => void; onDelete: (taskId: string) => void }) => {
    const { currentUser } = useAuth();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
    const [newChecklistItem, setNewChecklistItem] = useState('');
    const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
    
    useEffect(() => {
        if (task) {
            setTitle(task.title);
            setDescription(task.description || '');
            setChecklist(task.checklist || []);
            setDueDate(task.dueDate?.toDate());
        }
    }, [task]);

    if (!task) return null;

    const handleUpdate = (field: keyof Task, value: any) => {
        let activityLog;
        if (field === 'description' && value !== task.description) {
            activityLog = { text: `atualizou a descrição.`, timestamp: Timestamp.now(), user: currentUser?.displayName || 'Desconhecido' };
        }
        onUpdate(task.id, { [field]: value }, activityLog);
    };
    
    const handleTitleUpdate = () => {
        if (title !== task.title) {
            const activityLog = { text: `renomeou o cartão de "${task.title}" para "${title}"`, timestamp: Timestamp.now(), user: currentUser?.displayName || 'Desconhecido' };
            onUpdate(task.id, { title }, activityLog);
        }
    }
    
    const handleChecklistUpdate = (newChecklist: ChecklistItem[]) => {
        const activityLog = { text: `atualizou o checklist.`, timestamp: Timestamp.now(), user: currentUser?.displayName || 'Desconhecido' };
        setChecklist(newChecklist);
        onUpdate(task.id, { checklist: newChecklist }, activityLog);
    }

    const handleChecklistItemToggle = (index: number) => {
        const newChecklist = [...checklist];
        newChecklist[index].completed = !newChecklist[index].completed;
        handleChecklistUpdate(newChecklist);
    };

    const handleAddChecklistItem = () => {
        if (newChecklistItem.trim() === '') return;
        const newChecklist = [...checklist, { text: newChecklistItem, completed: false }];
        handleChecklistUpdate(newChecklist);
        setNewChecklistItem('');
    };

    const handleDeleteChecklistItem = (index: number) => {
        const newChecklist = checklist.filter((_, i) => i !== index);
        handleChecklistUpdate(newChecklist);
    }
    
    const handleDateUpdate = (date: Date | undefined) => {
        const newDueDate = date === undefined || date === null ? null : Timestamp.fromDate(date);
        setDueDate(date || undefined);
        const activityLog = { text: `atualizou a data de entrega para ${date ? format(date, "dd MMM yyyy", { locale: ptBR }) : 'Nenhuma'}`, timestamp: Timestamp.now(), user: currentUser?.displayName || 'Desconhecido' };
        onUpdate(task.id, { dueDate: newDueDate }, activityLog);
    }

    const handleAssignToSelf = () => {
        if (!currentUser) return;
        const activityLog = { text: `assumiu a tarefa.`, timestamp: Timestamp.now(), user: currentUser.displayName || 'Desconhecido' };
        onUpdate(task.id, { assignee: currentUser.displayName }, activityLog);
    }
    
    const checklistProgress = useMemo(() => {
        if (checklist.length === 0) return 0;
        const completed = checklist.filter(item => item.completed).length;
        return (completed / checklist.length) * 100;
    }, [checklist]);

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-3xl h-[80vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle>
                        <Input 
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            onBlur={handleTitleUpdate}
                            className="text-xl font-semibold border-0 shadow-none focus-visible:ring-0 p-0 h-auto"
                        />
                    </DialogTitle>
                    <DialogDescription>
                        na coluna <span className="font-semibold text-primary">{initialColumns.find(c => c.id === task.column)?.title}</span>
                    </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-3 gap-6 py-4 flex-1 overflow-y-auto pr-4">
                    {/* Coluna Principal */}
                    <div className="col-span-2 space-y-6">
                        {/* Descrição */}
                        <div>
                            <h4 className="font-semibold mb-2 flex items-center gap-2"><GripVertical className="w-5 h-5 text-muted-foreground"/>Descrição</h4>
                            <Textarea 
                                id="task-description"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                onBlur={() => handleUpdate('description', description)}
                                placeholder="Adicione uma descrição mais detalhada..."
                                className="bg-input border-border"
                            />
                        </div>

                        {/* Checklist */}
                        <div>
                            <div className="flex items-center gap-2">
                               <ListTodo className="w-5 h-5 text-muted-foreground"/>
                               <h4 className="font-semibold">Checklist</h4>
                            </div>
                            {checklist.length > 0 && <Progress value={checklistProgress} className="h-1.5 my-2"/>}
                            <div className="space-y-1 mt-2">
                                {checklist.map((item, index) => (
                                    <div key={index} className="flex items-center gap-2 group hover:bg-accent p-1 rounded">
                                        <CheckCircle onClick={() => handleChecklistItemToggle(index)} className={cn("w-5 h-5 cursor-pointer flex-shrink-0", item.completed ? 'text-primary' : 'text-muted-foreground/50')}/>
                                        <span className={cn("flex-1 text-sm", item.completed && "line-through text-muted-foreground")}>{item.text}</span>
                                        <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={() => handleDeleteChecklistItem(index)}><Trash2 className="w-3.5 h-3.5 text-destructive"/></Button>
                                    </div>
                                ))}
                            </div>
                            <div className="flex gap-2 mt-2">
                                <Input 
                                    placeholder="Adicionar item ao checklist" 
                                    value={newChecklistItem} 
                                    onChange={(e) => setNewChecklistItem(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleAddChecklistItem()}
                                    className="h-9 bg-input"
                                />
                                <Button onClick={handleAddChecklistItem} size="sm">Adicionar</Button>
                            </div>
                        </div>

                         {/* Atividade */}
                        <div>
                             <div className="flex items-center gap-2 mb-2">
                               <Activity className="w-5 h-5 text-muted-foreground"/>
                               <h4 className="font-semibold">Atividade Recente</h4>
                            </div>
                            <div className="space-y-3 text-sm text-muted-foreground border-l-2 border-border/50 pl-4 py-2">
                                {task.activity?.slice().reverse().map((act, index) => (
                                    <p key={index}>
                                      <span className="font-semibold text-foreground/80">{act.user}</span> {act.text} <span className="text-xs">({format(act.timestamp.toDate(), "dd MMM 'às' HH:mm", {locale: ptBR})})</span>
                                    </p>
                                ))}
                                <p><span className="font-semibold text-foreground/80">{task.activity?.[0]?.user || 'Alguém'}</span> criou este cartão em {format(task.createdAt.toDate(), "dd MMM yyyy", {locale: ptBR})}</p>
                            </div>
                        </div>
                    </div>
                     {/* Coluna Lateral */}
                    <div className="col-span-1 space-y-4">
                        <div>
                            <h4 className="font-semibold mb-2">Adicionar ao cartão</h4>
                            <div className="flex flex-col gap-2">
                               {task.assignee !== currentUser?.displayName && <Button variant="outline" className="w-full justify-start" onClick={handleAssignToSelf}><UserPlus className="mr-2 h-4 w-4"/>Assumir Tarefa</Button>}
                                <Button variant="outline" className="w-full justify-start"><File className="mr-2 h-4 w-4"/>Anexo</Button>
                                 <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !dueDate && "text-muted-foreground")}>
                                            <Calendar className="mr-2 h-4 w-4" />
                                            {dueDate ? format(dueDate, "dd 'de' MMMM", { locale: ptBR }) : <span>Data de entrega</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0">
                                        <CalendarPicker
                                            mode="single"
                                            selected={dueDate}
                                            onSelect={(date) => handleDateUpdate(date)}
                                            initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>
                        </div>
                         <div>
                            <h4 className="font-semibold mb-2">Responsável</h4>
                             {task.assignee ? (
                                <div className="flex items-center gap-2 mt-1">
                                    <Avatar className="h-8 w-8">
                                        {/* A foto do responsável viria aqui se estivesse disponível */}
                                        <AvatarFallback>{task.assignee.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <span className="font-medium text-sm">{task.assignee}</span>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">Ninguém assumiu esta tarefa ainda.</p>
                            )}
                        </div>
                        <div>
                            <h4 className="font-semibold mb-2">Ações</h4>
                            <Button variant="destructive" className="w-full justify-start" onClick={() => { onDelete(task.id); onClose(); }}>
                                <Trash2 className="mr-2 h-4 w-4"/>Excluir Tarefa
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default function TasksPage() {
  const { currentUser, db } = useAuth();
  const { toast } = useToast();
  
  const { tasks, isLoading } = useTaskStore('default');

  const [isClient, setIsClient] = useState(false);
  const [columns, setColumns] = useState<Record<ColumnId, Column>>({
    todo: { id: 'todo', title: 'A Fazer', tasks: [] },
    'in-progress': { id: 'in-progress', title: 'Em Progresso', tasks: [] },
    done: { id: 'done', title: 'Concluído', tasks: [] },
  });
  
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [addingTaskToColumn, setAddingTaskToColumn] = useState<ColumnId | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    const newColumns: Record<ColumnId, Column> = {
      todo: { id: 'todo', title: 'A Fazer', tasks: [] },
      'in-progress': { id: 'in-progress', title: 'Em Progresso', tasks: [] },
      done: { id: 'done', title: 'Concluído', tasks: [] },
    };

    tasks.forEach(task => {
        if (newColumns[task.column]) {
            newColumns[task.column].tasks.push(task);
        }
    });

    for (const columnId in newColumns) {
        newColumns[columnId as ColumnId].tasks.sort((a, b) => a.order - b.order);
    }
    setColumns(newColumns);
  }, [tasks]);

  const handleUpdateTask = useCallback(async (taskId: string, updates: Partial<Task>, activityLog?: ActivityLog) => {
    if (!db) return;
    const taskRef = doc(db, 'tasks', taskId);
    try {
        const dataToUpdate: { [key: string]: any } = { ...updates };
        
        if (updates.dueDate === null) {
            dataToUpdate.dueDate = null;
        }

        if (activityLog) {
            dataToUpdate.activity = arrayUnion(activityLog);
        }
        
        await updateDoc(taskRef, dataToUpdate);

        // Update selected task in dialog
        if (selectedTask && selectedTask.id === taskId) {
           setSelectedTask(prev => prev ? { ...prev, ...dataToUpdate } : null);
        }

    } catch (error) {
        console.error("Error updating task: ", error);
        toast({
            variant: "destructive",
            title: "Erro ao atualizar tarefa",
        });
    }
  }, [toast, db, selectedTask]);

  const handleDeleteTask = useCallback(async (taskId: string) => {
      if (!db) return;
      if (!confirm("Tem certeza que deseja excluir esta tarefa? Esta ação não pode ser desfeita.")) {
          return;
      }
      try {
          await deleteDoc(doc(db, "tasks", taskId));
          toast({
              title: "Tarefa Excluída",
          });
      } catch (error) {
          console.error("Error deleting task: ", error);
          toast({
              variant: "destructive",
              title: "Erro ao excluir tarefa",
          });
      }
  }, [toast, db]);

  const handleOpenTaskDetail = (task: Task) => {
    setSelectedTask(task);
    setIsDetailDialogOpen(true);
  };
  
  const handleAddNewTask = useCallback(async (columnId: ColumnId) => {
    if (!currentUser || !newTaskTitle.trim() || !db) {
      setAddingTaskToColumn(null);
      setNewTaskTitle('');
      return;
    }

    try {
        const order = columns[columnId].tasks.length;
        const boardId = 'default';

        await addDoc(collection(db, "tasks"), {
            boardId: boardId,
            uid: currentUser.uid,
            title: newTaskTitle,
            description: '',
            tag: 'Geral',
            assignee: '',
            column: columnId,
            order: order,
            createdAt: Timestamp.now(),
            activity: [{ text: 'criou este cartão', timestamp: Timestamp.now(), user: currentUser.displayName }],
            checklist: [],
            dueDate: null,
        });
        
    } catch (error) {
        console.error("Error adding new task: ", error);
        toast({
            variant: "destructive",
            title: "Erro ao adicionar tarefa",
        });
    } finally {
        setAddingTaskToColumn(null);
        setNewTaskTitle('');
    }
  }, [currentUser, db, newTaskTitle, toast, columns]);

  const onDragEnd = (result: DropResult) => {
    const { source, destination, draggableId } = result;

    if (!destination || !db) return;

    const sourceColId = source.droppableId as ColumnId;
    const destColId = destination.droppableId as ColumnId;

    const batch = writeBatch(db);

    // Reordering in the same column
    if (sourceColId === destColId) {
        const column = columns[sourceColId];
        const newTasks = Array.from(column.tasks);
        const [movedTask] = newTasks.splice(source.index, 1);
        newTasks.splice(destination.index, 0, movedTask);

        newTasks.forEach((task, index) => {
            if (task.order !== index) {
                const taskRef = doc(db, 'tasks', task.id);
                batch.update(taskRef, { order: index });
            }
        });
    } else { // Moving to a different column
        const sourceColumn = columns[sourceColId];
        const destColumn = columns[destColId];
        const movedTask = sourceColumn.tasks.find(t => t.id === draggableId);

        if (!movedTask) return;

        // Update moved task
        const taskRef = doc(db, 'tasks', draggableId);
        const activityLog: ActivityLog = {
            text: `moveu de "${sourceColumn.title}" para "${destColumn.title}"`,
            timestamp: Timestamp.now(),
            user: currentUser?.displayName || 'Desconhecido',
        };
        batch.update(taskRef, {
            column: destColId,
            order: destination.index,
            activity: arrayUnion(activityLog)
        });

        // Update order of remaining tasks in source column
        sourceColumn.tasks.forEach((task, index) => {
            if (index > source.index) {
                const otherTaskRef = doc(db, 'tasks', task.id);
                batch.update(otherTaskRef, { order: index - 1 });
            }
        });

        // Update order of tasks in destination column
        destColumn.tasks.forEach((task, index) => {
            if (index >= destination.index) {
                const otherTaskRef = doc(db, 'tasks', task.id);
                batch.update(otherTaskRef, { order: index + 1 });
            }
        });
    }

    batch.commit().catch(error => {
      console.error("Error updating tasks in batch: ", error);
      toast({
        variant: "destructive",
        title: "Erro ao mover tarefa"
      });
    });
};


  return (
    <>
        <main className="flex flex-col flex-1 h-full overflow-hidden bg-background">
             <header className="p-4 border-b border-border">
                <h1 className="text-xl font-semibold">Mural do Projeto Alpha</h1>
                {/* Outros controles do cabeçalho do mural virão aqui */}
            </header>
            <div className="flex-1 p-4 overflow-x-auto">
              {(!isClient || isLoading) ? (
                  <div className="flex gap-4 h-full">
                  {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="bg-card/50 rounded-xl w-80 flex-shrink-0 p-1">
                          <div className="p-4 space-y-2"> <Skeleton className="h-6 w-1/2" /> </div>
                          <div className="px-4 pb-4 space-y-4"> <Skeleton className="h-20 w-full" /> <Skeleton className="h-20 w-full" /> </div>
                      </div>
                  ))}
                  </div>
              ) : (
                  <DragDropContext onDragEnd={onDragEnd}>
                      <div className="flex gap-4 h-full items-start">
                          {Object.values(columns).map((col) => (
                            <div key={col.id} className="bg-card/50 rounded-xl w-80 flex-shrink-0">
                                <div className="flex items-center justify-between p-4">
                                    <h2 className="font-semibold text-foreground">{col.title}</h2>
                                    <MoreHorizontal className="w-5 h-5 text-muted-foreground"/>
                                </div>
                                <Droppable droppableId={col.id}>
                                  {(provided, snapshot) => (
                                    <div 
                                      {...provided.droppableProps}
                                      ref={provided.innerRef}
                                      className={cn("px-4 pb-2 min-h-[100px] transition-colors", snapshot.isDraggingOver && "bg-accent")}
                                    >
                                      {col.tasks.map((task, index) => (
                                          <Draggable draggableId={task.id} index={index} key={task.id}>
                                              {(provided) => (
                                                  <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}>
                                                      <TaskCard task={task} onOpenDetail={handleOpenTaskDetail} />
                                                  </div>
                                              )}
                                          </Draggable>
                                      ))}
                                      {provided.placeholder}
                                    </div>
                                  )}
                                </Droppable>
                                <div className="p-4 pt-2">
                                    {addingTaskToColumn === col.id ? (
                                        <div className="space-y-2">
                                            <Textarea
                                                placeholder="Insira um título para este cartão..."
                                                value={newTaskTitle}
                                                onChange={(e) => setNewTaskTitle(e.target.value)}
                                                autoFocus
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter' && !e.shiftKey) {
                                                    e.preventDefault();
                                                    handleAddNewTask(col.id);
                                                  }
                                                }}
                                                onBlur={() => {
                                                  if(newTaskTitle.trim() === '') {
                                                    setAddingTaskToColumn(null);
                                                  }
                                                }}
                                                className="bg-input"
                                            />
                                            <div className="flex items-center gap-2">
                                                <Button onClick={() => handleAddNewTask(col.id)} disabled={!newTaskTitle.trim()}>Adicionar Cartão</Button>
                                                <Button variant="ghost" onClick={() => setAddingTaskToColumn(null)}>Cancelar</Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <Button variant="ghost" className="w-full justify-start" onClick={() => setAddingTaskToColumn(col.id)}>
                                            <Plus className="w-4 h-4 mr-2"/> Adicionar um cartão
                                        </Button>
                                    )}
                                </div>
                            </div>
                          ))}
                      </div>
                  </DragDropContext>
              )}
            </div>
        </main>
        <TaskDetailDialog 
          task={selectedTask}
          isOpen={isDetailDialogOpen}
          onClose={() => setIsDetailDialogOpen(false)}
          onUpdate={handleUpdateTask}
          onDelete={handleDeleteTask}
        />
    </>
  );
}

    