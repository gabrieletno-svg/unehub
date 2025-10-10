'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, User, MoreHorizontal, Trash2, Plus, Check, ChevronsUpDown, Paperclip, MessageSquare, ListTodo, Activity, Copy, CheckCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/auth-context';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, deleteDoc, Timestamp, orderBy, arrayUnion, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Calendar as CalendarPicker } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { useTaskStore } from '@/hooks/use-task-store';
import type { Task, ColumnId, Column, ChecklistItem, ActivityLog } from '@/lib/types';
import { Progress } from '@/components/ui/progress';
import { format, isPast } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type SelectableItem = {
    value: string;
    label: string;
};


const initialColumns: Omit<Column, 'tasks'>[] = [
  { id: 'todo', title: 'A Fazer' },
  { id: 'in-progress', title: 'Em Progresso' },
  { id: 'done', title: 'Concluído' },
];

const tagColors: {[key: string]: string} = {
    'marketing': 'bg-orange-400/20 text-orange-500 border-orange-400/30',
    'desenvolvimento': 'bg-blue-400/20 text-blue-500 border-blue-400/30',
    'design': 'bg-purple-400/20 text-purple-500 border-purple-400/30',
}

const TaskCard = ({ task, index, onOpenDetail }: { task: Task, index: number, onOpenDetail: (task: Task) => void }) => {
  const checklistProgress = useMemo(() => {
    if (!task.checklist || task.checklist.length === 0) return 0;
    const completed = task.checklist.filter(item => item.completed).length;
    return (completed / task.checklist.length) * 100;
  }, [task.checklist]);

  const dueDate = task.dueDate ? task.dueDate.toDate() : null;
  const isOverdue = dueDate && isPast(dueDate) && task.column !== 'done';

  return (
    <Draggable draggableId={task.id} index={index}>
      {(provided) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className="mb-4"
        >
          <Card 
            className="bg-card-foreground/5 p-4 rounded-lg border-border/60 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => onOpenDetail(task)}
          >
            <CardContent className="p-0">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-semibold text-card-foreground text-sm">{task.title}</h3>
              </div>
              <div className="flex flex-wrap gap-1 mb-3">
                <Badge variant="secondary" className={cn('text-xs', tagColors[task.tag.toLowerCase()] || 'bg-gray-400/20 text-gray-500 border-gray-400/30', 'capitalize')}>{task.tag}</Badge>
              </div>
              
              {task.checklist && task.checklist.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                  <ListTodo className="w-3.5 h-3.5" />
                  <span>{task.checklist.filter(i => i.completed).length}/{task.checklist.length}</span>
                  <Progress value={checklistProgress} className="h-1.5 w-20" />
                </div>
              )}

              <div className="flex justify-between items-center text-xs text-muted-foreground">
                <div className={cn("flex items-center gap-2", isOverdue && "text-destructive font-semibold")}>
                  {dueDate && <>
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{format(dueDate, "dd MMM", { locale: ptBR })}</span>
                  </>}
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5" />
                  <span className="capitalize">{task.assignee}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </Draggable>
  );
};


const CreationCombobox = ({
  items,
  value,
  onSelect,
  placeholder,
}: {
  items: SelectableItem[];
  value: string;
  onSelect: (value: string) => void;
  placeholder: string;
}) => {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');

  const handleSelect = (selectedValue: string) => {
    onSelect(selectedValue);
    setInputValue(''); 
    setOpen(false);
  };
  
  const handleCreate = () => {
    if (inputValue.trim()) {
      handleSelect(inputValue.trim().toLowerCase());
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
        >
          <span className="capitalize">
            {value
              ? items.find((item) => item.value === value)?.label || value
              : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
        <Command filter={(itemValue, search) => itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0 }>
          <CommandInput placeholder={placeholder} value={inputValue} onValueChange={setInputValue}/>
          <CommandList>
            <CommandEmpty>
              <Button
                onClick={handleCreate}
                variant="ghost"
                className="w-full justify-start"
              >
                <Plus className="mr-2 h-4 w-4" />
                Criar: "{inputValue}"
              </Button>
            </CommandEmpty>
            <CommandGroup>
              {items.map((item) => (
                <CommandItem
                  key={item.value}
                  value={item.value}
                  onSelect={(currentValue) => {
                    handleSelect(currentValue === value ? '' : currentValue);
                  }}
                  className="flex justify-between items-center"
                >
                  <div className="flex items-center">
                    <Check className={cn('mr-2 h-4 w-4', value === item.value ? 'opacity-100' : 'opacity-0')} />
                    <span className="capitalize">{item.label}</span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

const TaskDetailDialog = ({ task, isOpen, onClose, onUpdate, onDelete }: { task: Task | null; isOpen: boolean; onClose: () => void; onUpdate: (taskId: string, updates: Partial<Task>) => void; onDelete: (taskId: string) => void }) => {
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
        onUpdate(task.id, { [field]: value });
    };

    const handleChecklistItemToggle = (index: number) => {
        const newChecklist = [...checklist];
        newChecklist[index].completed = !newChecklist[index].completed;
        setChecklist(newChecklist);
        handleUpdate('checklist', newChecklist);
    };

    const handleAddChecklistItem = () => {
        if (newChecklistItem.trim() === '') return;
        const newChecklist = [...checklist, { text: newChecklistItem, completed: false }];
        setChecklist(newChecklist);
        handleUpdate('checklist', newChecklist);
        setNewChecklistItem('');
    };

    const handleDeleteChecklistItem = (index: number) => {
        const newChecklist = checklist.filter((_, i) => i !== index);
        setChecklist(newChecklist);
        handleUpdate('checklist', newChecklist);
    }
    
    const checklistProgress = useMemo(() => {
        if (checklist.length === 0) return 0;
        const completed = checklist.filter(item => item.completed).length;
        return (completed / checklist.length) * 100;
    }, [checklist]);

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        <Input 
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            onBlur={() => handleUpdate('title', title)}
                            className="text-lg font-semibold border-0 shadow-none focus-visible:ring-0 p-0"
                        />
                    </DialogTitle>
                    <DialogDescription>
                        Na coluna <span className="font-semibold text-primary">{initialColumns.find(c => c.id === task.column)?.title}</span>
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-6 py-4 max-h-[60vh] overflow-y-auto pr-4">
                    {/* Descrição */}
                    <div>
                        <Label htmlFor="task-description" className="font-semibold">Descrição</Label>
                        <Textarea 
                            id="task-description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            onBlur={() => handleUpdate('description', description)}
                            placeholder="Adicione uma descrição mais detalhada..."
                            className="mt-2"
                        />
                    </div>

                    {/* Prazo */}
                    <div>
                        <Label className="font-semibold">Prazo</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" className={cn("w-full justify-start text-left font-normal mt-2", !dueDate && "text-muted-foreground")}>
                                    <Calendar className="mr-2 h-4 w-4" />
                                    {dueDate ? format(dueDate, "PPP", { locale: ptBR }) : <span>Definir prazo</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <CalendarPicker
                                    mode="single"
                                    selected={dueDate}
                                    onSelect={(date) => {
                                        const newDueDate = date === undefined || date === null ? null : Timestamp.fromDate(date);
                                        setDueDate(date || undefined);
                                        handleUpdate('dueDate', newDueDate);
                                    }}
                                    initialFocus
                                />
                            </PopoverContent>
                        </Popover>
                    </div>

                    {/* Checklist */}
                    <div>
                        <div className="flex items-center gap-2">
                           <ListTodo className="w-5 h-5"/>
                           <h4 className="font-semibold">Checklist</h4>
                        </div>
                        {checklist.length > 0 && <Progress value={checklistProgress} className="h-2 my-2"/>}
                        <div className="space-y-2 mt-2">
                            {checklist.map((item, index) => (
                                <div key={index} className="flex items-center gap-2 group">
                                    <CheckCircle onClick={() => handleChecklistItemToggle(index)} className={cn("w-5 h-5 cursor-pointer", item.completed ? 'text-primary' : 'text-muted-foreground')}/>
                                    <span className={cn("flex-1 text-sm", item.completed && "line-through text-muted-foreground")}>{item.text}</span>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={() => handleDeleteChecklistItem(index)}><Trash2 className="w-4 h-4 text-destructive"/></Button>
                                </div>
                            ))}
                        </div>
                        <div className="flex gap-2 mt-2">
                            <Input 
                                placeholder="Adicionar item" 
                                value={newChecklistItem} 
                                onChange={(e) => setNewChecklistItem(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleAddChecklistItem()}
                            />
                            <Button onClick={handleAddChecklistItem}>Adicionar</Button>
                        </div>
                    </div>
                    
                    {/* Atividade */}
                    <div>
                         <div className="flex items-center gap-2 mb-2">
                           <Activity className="w-5 h-5"/>
                           <h4 className="font-semibold">Atividade Recente</h4>
                        </div>
                        <div className="space-y-2 text-sm text-muted-foreground">
                            {task.activity?.slice().reverse().map((act, index) => (
                                <p key={index}>- {act.text} <span className="text-xs">({format(act.timestamp.toDate(), "dd/MM 'às' HH:mm")})</span></p>
                            ))}
                            <p>- Tarefa criada por {task.assignee} em {format(task.createdAt.toDate(), "dd/MM/yyyy")}</p>
                        </div>
                    </div>

                </div>
                <DialogFooter className="flex justify-between w-full">
                    <Button variant="destructive" onClick={() => { onDelete(task.id); onClose(); }}>
                        <Trash2 className="mr-2 h-4 w-4"/>Excluir Tarefa
                    </Button>
                    <DialogClose asChild>
                        <Button>Fechar</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};



export default function TasksPage() {
  const { currentUser, db } = useAuth();
  const [isClient, setIsClient] = useState(false);
  
  const [isNewTaskDialogOpen, setIsNewTaskDialogOpen] = useState(false);
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskTag, setNewTaskTag] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  
  const { toast } = useToast();
  const { tasks, isLoading } = useTaskStore();


  useEffect(() => {
    setIsClient(true);
  }, []);

  const handleUpdateTask = useCallback(async (taskId: string, updates: Partial<Task>) => {
    if (!db) return;
    const taskRef = doc(db, 'tasks', taskId);
    try {
        const dataToUpdate: { [key: string]: any } = { ...updates };
        
        if (updates.dueDate === null) {
            dataToUpdate.dueDate = null;
        }

        await updateDoc(taskRef, dataToUpdate);
        toast({
            title: "Tarefa atualizada!",
        });
    } catch (error) {
        console.error("Error updating task: ", error);
        toast({
            variant: "destructive",
            title: "Erro ao atualizar tarefa",
        });
    }
  }, [toast, db]);
  

  const resetAndCloseDialog = () => {
    setNewTaskTitle('');
    setNewTaskDescription('');
    setNewTaskTag('');
    setNewTaskAssignee('');
    setIsNewTaskDialogOpen(false);
  }

  const handleOpenTaskDetail = (task: Task) => {
    setSelectedTask(task);
    setIsDetailDialogOpen(true);
  }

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


  const { tags, assignees } = useMemo(() => {
    const tagSet = new Set<string>();
    const assigneeSet = new Set<string>();
    tasks.forEach(task => {
        if(task.tag) tagSet.add(task.tag.toLowerCase());
        if(task.assignee) assigneeSet.add(task.assignee.toLowerCase());
    });
    return {
        tags: Array.from(tagSet).map(t => ({ value: t, label: t })),
        assignees: Array.from(assigneeSet).map(a => ({ value: a, label: a })),
    };
  }, [tasks]);
  
  const memoizedColumns = useMemo(() => {
    const columns: Record<ColumnId, Column> = {
      todo: { id: 'todo', title: 'A Fazer', tasks: [] },
      'in-progress': { id: 'in-progress', title: 'Em Progresso', tasks: [] },
      done: { id: 'done', title: 'Concluído', tasks: [] },
    };

    tasks.forEach(task => {
        if (columns[task.column]) {
            columns[task.column].tasks.push(task);
        }
    });

    for (const columnId in columns) {
        columns[columnId as ColumnId].tasks.sort((a, b) => a.order - b.order);
    }

    return Object.values(columns);
  }, [tasks]);

  const onDragEnd = (result: DropResult) => {
    const { source, destination, draggableId } = result;
  
    if (!destination || !db) {
      return;
    }
  
    const sourceColId = source.droppableId as ColumnId;
    const destColId = destination.droppableId as ColumnId;
  
    // Firestore is the source of truth, so we just update it.
    // The onSnapshot listener will handle the UI update.
    const batch = writeBatch(db);
  
    if (sourceColId === destColId) {
      // Reordering within the same column
      const column = memoizedColumns.find(c => c.id === sourceColId);
      if (!column) return;
  
      const newTasks = Array.from(column.tasks);
      const [movedTask] = newTasks.splice(source.index, 1);
      newTasks.splice(destination.index, 0, movedTask);
  
      // Update the 'order' of all affected tasks in the batch
      newTasks.forEach((task, index) => {
        const taskRef = doc(db, 'tasks', task.id);
        batch.update(taskRef, { order: index });
      });
  
    } else {
      // Moving to a different column
      const destColumn = memoizedColumns.find(c => c.id === destColId);
      if (!destColumn) return;
      
      const taskRef = doc(db, 'tasks', draggableId);
      
      const activityLog: ActivityLog = {
          text: `moveu de "${initialColumns.find(c => c.id === sourceColId)?.title}" para "${initialColumns.find(c => c.id === destColId)?.title}"`,
          timestamp: Timestamp.now(),
      };
      
      // Update column, order and activity log for the moved task
      batch.update(taskRef, {
          column: destColId,
          order: destination.index,
          activity: arrayUnion(activityLog)
      });
  
      // Update order for tasks in the destination column
      destColumn.tasks.forEach((task, index) => {
        if (index >= destination.index && task.id !== draggableId) {
           const otherTaskRef = doc(db, 'tasks', task.id);
           batch.update(otherTaskRef, { order: index + 1 });
        }
      });
    }
  
    // Commit all updates in one go
    batch.commit().catch(error => {
      console.error("Error updating tasks in batch: ", error);
      toast({
        variant: "destructive",
        title: "Erro ao mover tarefa"
      });
    });
  };

  const handleAddNewTask = useCallback(async () => {
    if (!currentUser || !newTaskTitle || !newTaskTag || !newTaskAssignee || !db) {
      toast({
          variant: "destructive",
          title: "Campos obrigatórios",
          description: "Por favor, preencha o título, a tag e o responsável."
      });
      return;
    }

    try {
        const tasksInTodo = memoizedColumns.find(c => c.id === 'todo')?.tasks.length || 0;

        const newTaskData: Omit<Task, 'id' | 'dueDate'> & { dueDate?: Timestamp } = {
            uid: currentUser.uid,
            title: newTaskTitle,
            description: newTaskDescription,
            tag: newTaskTag,
            assignee: newTaskAssignee,
            column: 'todo' as ColumnId,
            order: tasksInTodo,
            createdAt: Timestamp.now(),
            activity: [],
            checklist: [],
        };
        
        await addDoc(collection(db, "tasks"), newTaskData);
        
        await addDoc(collection(db, "notifications"), {
            uid: currentUser.uid,
            message: `Nova tarefa adicionada: "${newTaskTitle}"`,
            href: "/tasks",
            read: false,
            createdAt: Timestamp.now(),
        });
        
        resetAndCloseDialog();
        toast({
            title: "Tarefa Adicionada!",
            description: "Sua nova tarefa foi salva com sucesso.",
        });

    } catch (error) {
        console.error("Error adding new task: ", error);
        toast({
            variant: "destructive",
            title: "Erro ao adicionar tarefa",
            description: "A requisição falhou. Verifique os dados e tente novamente."
        });
    }
  }, [currentUser, db, newTaskTitle, newTaskDescription, newTaskTag, newTaskAssignee, toast, memoizedColumns]);


  return (
    <>
        <main className="flex flex-col flex-1 h-full overflow-hidden">
            <div className="flex-1 p-6 overflow-x-auto">
              {(!isClient || isLoading) ? (
                  <div className="flex gap-6 h-full">
                  {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="bg-card rounded-xl w-80 md:w-96 flex-shrink-0 p-1">
                          <div className="p-4 space-y-2">
                              <Skeleton className="h-6 w-1/2" />
                              <Skeleton className="h-4 w-1/4" />
                          </div>
                          <div className="flex-1 px-4 pb-4 space-y-4">
                            <Skeleton className="h-24 w-full" />
                            <Skeleton className="h-24 w-full" />
                          </div>
                      </div>
                  ))}
                  </div>
              ) : (
                  <DragDropContext onDragEnd={onDragEnd}>
                      <div className="flex gap-6 h-full">
                          {memoizedColumns.map((col) => (
                            <Droppable droppableId={col.id} key={col.id}>
                              {(provided, snapshot) => (
                                <div 
                                  {...provided.droppableProps}
                                  ref={provided.innerRef}
                                  className={cn(
                                      "bg-card rounded-xl w-[90vw] max-w-sm md:w-96 flex flex-col p-1 flex-shrink-0",
                                      snapshot.isDraggingOver && "bg-accent"
                                  )}
                                >
                                  <div className="flex items-center justify-between p-4">
                                      <div className="flex items-center gap-2">
                                          <div className={`w-2.5 h-2.5 rounded-full ${
                                              col.id === 'todo' ? 'bg-gray-400' : 
                                              col.id === 'in-progress' ? 'bg-blue-500' : 'bg-green-500'
                                          }`}></div>
                                          <h2 className="font-semibold">{col.title}</h2>
                                      </div>
                                      <Badge variant="secondary" className="text-muted-foreground">{col.tasks.length}</Badge>
                                  </div>
                                  <div className="flex-1 px-4 pb-4 overflow-y-auto min-h-[100px]">
                                      {col.tasks.map((task, index) => (
                                          <TaskCard key={task.id} task={task} index={index} onOpenDetail={handleOpenTaskDetail} />
                                      ))}
                                      {provided.placeholder}
                                      {col.tasks.length === 0 && !snapshot.isDraggingOver && (
                                          <div className="text-center text-sm text-muted-foreground py-10">
                                              Nenhuma tarefa aqui.
                                          </div>
                                      )}
                                  </div>
                                </div>
                              )}
                            </Droppable>
                          ))}
                      </div>
                  </DragDropContext>
              )}
            </div>
        </main>
        <Dialog open={isNewTaskDialogOpen} onOpenChange={setIsNewTaskDialogOpen}>
            <DialogTrigger asChild>
                <Button className="fixed bottom-20 right-6 md:bottom-8 md:right-8 bg-primary hover:bg-primary/90 text-primary-foreground rounded-full w-14 h-14 md:w-16 md:h-16 shadow-lg z-30">
                    <Plus className="h-7 w-7 md:h-8 md:w-8" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px]" onPointerDownOutside={(e) => e.preventDefault()}>
                <DialogHeader>
                    <DialogTitle>Criar Nova Tarefa</DialogTitle>
                    <DialogDescription>
                        Preencha os detalhes abaixo para adicionar uma nova tarefa ao painel.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="title" className="text-right">Título</Label>
                        <Input id="title" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} className="col-span-3" placeholder="Ex: Desenvolver página de login" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="description" className="text-right">Descrição</Label>
                        <Textarea id="description" value={newTaskDescription} onChange={(e) => setNewTaskDescription(e.target.value)} className="col-span-3" placeholder="Ex: Implementar a interface e a lógica de autenticação..." />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="tag" className="text-right">Tag</Label>
                         <div className="col-span-3">
                            <CreationCombobox
                                items={tags}
                                value={newTaskTag}
                                onSelect={setNewTaskTag}
                                placeholder="Selecione ou crie uma tag"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="assignee" className="text-right">Responsável</Label>
                        <div className="col-span-3">
                           <CreationCombobox
                                items={assignees}
                                value={newTaskAssignee}
                                onSelect={setNewTaskAssignee}
                                placeholder="Selecione ou crie um responsável"
                            />
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="secondary" onClick={resetAndCloseDialog}>Cancelar</Button>
                    </DialogClose>
                    <Button type="submit" onClick={handleAddNewTask}>Salvar Tarefa</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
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
