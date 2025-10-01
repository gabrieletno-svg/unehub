
'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, User, MoreHorizontal, Trash2, Plus, Check, ChevronsUpDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, deleteDoc, Timestamp, orderBy } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';


export type Task = {
  id: string;
  title: string;
  description: string;
  tag: string;
  dueDate: Timestamp | null;
  assignee: string;
  column: ColumnId;
  uid: string;
};

export type ColumnId = 'todo' | 'in-progress' | 'done';

export type Column = {
  id: ColumnId;
  title: string;
  tasks: Task[];
};

type SelectableItem = {
    id: string;
    name: string;
    uid: string;
};


const initialColumns: Omit<Column, 'tasks'>[] = [
  { id: 'todo', title: 'A Fazer' },
  { id: 'in-progress', title: 'Em Progresso' },
  { id: 'done', title: 'Concluído' },
];

const tagColors: {[key: string]: string} = {
    'Marketing': 'bg-orange-400/20 text-orange-500 border-orange-400/30',
    'Desenvolvimento': 'bg-blue-400/20 text-blue-500 border-blue-400/30',
    'Design': 'bg-purple-400/20 text-purple-500 border-purple-400/30',
}


const TaskCard = ({ task, onMoveTask, onDeleteTask }: { task: Task, onMoveTask: (taskId: string, targetColumn: ColumnId) => void, onDeleteTask: (taskId: string) => void }) => {
  return (
    <Card className="mb-4 bg-card-foreground/5 p-4 rounded-lg border-border/60 hover:shadow-lg transition-shadow">
      <CardContent className="p-0">
        <div className="flex justify-between items-start">
          <h3 className="font-semibold text-card-foreground">{task.title}</h3>
           <DropdownMenu>
            <DropdownMenuTrigger asChild>
               <Button variant="ghost" size="icon" className="w-6 h-6">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onMoveTask(task.id, 'todo')}>
                Mover para A Fazer
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMoveTask(task.id, 'in-progress')}>
                Mover para Em Progresso
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMoveTask(task.id, 'done')}>
                Mover para Concluído
              </DropdownMenuItem>
              <DropdownMenuSeparator />
               <DropdownMenuItem onClick={() => onDeleteTask(task.id)} className="text-destructive focus:text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
         <Badge variant="secondary" className={cn(tagColors[task.tag] || 'bg-gray-400/20 text-gray-500 border-gray-400/30', 'capitalize')}>{task.tag}</Badge>
        <p className="text-sm text-muted-foreground mt-2 mb-4">{task.description}</p>
        <div className="flex justify-between items-center text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5" />
            <span>{task.dueDate ? task.dueDate.toDate().toLocaleDateString('pt-BR') : 'Sem prazo'}</span>
          </div>
          <div className="flex items-center gap-2">
            <User className="w-3.5 h-3.5" />
            <span className="capitalize">{task.assignee}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};


const Combobox = ({
  items,
  value,
  onSelect,
  onDelete,
  placeholder,
  notFoundMessage,
}: {
  items: SelectableItem[];
  value: string;
  onSelect: (value: string) => void;
  onDelete: (id: string, collectionName: string) => void;
  placeholder: string;
  notFoundMessage: string;
}) => {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);

  const formattedItems = useMemo(() => items.map(item => ({
    value: item.name.toLowerCase(),
    label: item.name,
    id: item.id
  })), [items]);

  const collectionName = placeholder === 'Selecione uma tag' ? 'tags' : 'assignees';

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
              ? formattedItems.find((item) => item.value === value.toLowerCase())?.label
              : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
        <Command
            filter={(value, search) => {
              if (value.includes(search)) return 1;
              return 0;
            }}
        >
          <CommandInput placeholder={placeholder} value={inputValue} onValueChange={setInputValue}/>
          <CommandList>
            <CommandEmpty onSelect={() => {
                onSelect(inputValue);
                setOpen(false);
            }}>
                <div className="p-2 text-sm cursor-pointer">
                    {notFoundMessage} <span className="font-semibold capitalize">{`"${inputValue}"`}</span>
                </div>
            </CommandEmpty>
            <CommandGroup>
              {formattedItems.map((item) => (
                <CommandItem
                  key={item.id}
                  value={item.value}
                  onSelect={(currentValue) => {
                    const newValue = currentValue === value ? '' : currentValue
                    onSelect(newValue);
                    setInputValue(newValue);
                    setOpen(false);
                  }}
                  className="flex justify-between items-center"
                >
                  <div className="flex items-center">
                    <Check
                      className={cn(
                        'mr-2 h-4 w-4',
                        value.toLowerCase() === item.value ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    <span className="capitalize">{item.label}</span>
                  </div>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onDelete(item.id, collectionName);}}>
                      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive"/>
                  </Button>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};



export default function TasksPage() {
  const [columns, setColumns] = useState<Column[]>(initialColumns.map(col => ({ ...col, tasks: [] })));
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskTag, setNewTaskTag] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const useCollection = (collectionName: string) => {
    const [items, setItems] = useState<SelectableItem[]>([]);
    
    useEffect(() => {
        if (!currentUser) {
            setItems([]);
            return;
        }

        const q = query(
            collection(db, collectionName), 
            where("uid", "==", currentUser.uid),
            orderBy("name", "asc")
        );
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedItems = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SelectableItem));
            setItems(fetchedItems);
        });

        return () => unsubscribe();
    }, [currentUser, collectionName]);

    return items;
  };
  
  const tags = useCollection('tags');
  const assignees = useCollection('assignees');


  useEffect(() => {
    if (!currentUser) {
        setIsLoading(false);
        setColumns(initialColumns.map(col => ({ ...col, tasks: [] })));
        return;
    };
    setIsLoading(true);

    const q = query(collection(db, "tasks"), where("uid", "==", currentUser.uid));
    
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const userTasks = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
        
        setColumns(prevColumns => prevColumns.map(col => ({
            ...col,
            tasks: userTasks.filter(task => task.column === col.id)
        })));

        setIsLoading(false);
    }, (error) => {
        console.error("Error fetching real-time tasks: ", error);
        toast({
            variant: "destructive",
            title: "Erro ao buscar tarefas",
            description: "Não foi possível carregar suas tarefas em tempo real.",
        });
        setIsLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser, toast]);

  const handleMoveTask = useCallback(async (taskId: string, targetColumnId: ColumnId) => {
    const taskRef = doc(db, 'tasks', taskId);
    try {
        await updateDoc(taskRef, { column: targetColumnId });
        toast({
            title: "Tarefa movida!",
            description: `A tarefa foi movida com sucesso.`
        });
    } catch (error) {
        console.error("Error moving task: ", error);
        toast({
            variant: "destructive",
            title: "Erro ao mover tarefa",
        });
    }
  }, [toast]);

  const manageItem = useCallback(async (collectionName: string, itemName: string) => {
    if (!currentUser || !itemName) return null;
    
    const itemNameLower = itemName.toLowerCase();
    const currentItems = collectionName === 'tags' ? tags : assignees;
    
    const existingItem = currentItems.find(item => item.name.toLowerCase() === itemNameLower);
    
    if (existingItem) {
        return existingItem.name;
    }

    const docRef = await addDoc(collection(db, collectionName), {
        uid: currentUser.uid,
        name: itemName,
        createdAt: Timestamp.now()
    });

    return itemName;
  }, [currentUser, tags, assignees]);

  const handleAddNewTask = useCallback(async () => {
    if (!currentUser || !newTaskTitle || !newTaskTag || !newTaskAssignee) {
      toast({
          variant: "destructive",
          title: "Campos obrigatórios",
          description: "Por favor, preencha o título, a tag e o responsável."
      });
      return;
    }

    try {
        const finalTag = await manageItem('tags', newTaskTag);
        const finalAssignee = await manageItem('assignees', newTaskAssignee);
        
        if(!finalTag || !finalAssignee) return;

        await addDoc(collection(db, "tasks"), {
            uid: currentUser.uid,
            title: newTaskTitle,
            description: newTaskDescription,
            tag: finalTag,
            assignee: finalAssignee,
            dueDate: null,
            column: 'todo',
        });
        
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
        });
    }
  }, [currentUser, newTaskTitle, newTaskDescription, newTaskTag, newTaskAssignee, manageItem, toast]);

  const handleDeleteTask = useCallback(async (taskId: string) => {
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
  }, [toast]);

  const handleDeleteSelectableItem = useCallback(async (id: string, collectionName: string) => {
      if (!confirm(`Tem certeza que deseja excluir este item?`)) return;
      try {
          await deleteDoc(doc(db, collectionName, id));
           toast({
              title: "Item excluído!",
          });
      } catch (error) {
          toast({
              variant: "destructive",
              title: "Erro ao excluir item",
          });
      }
  }, [toast]);

  const resetAndCloseDialog = () => {
    setNewTaskTitle('');
    setNewTaskDescription('');
    setNewTaskTag('');
    setNewTaskAssignee('');
    setIsDialogOpen(false);
  }

  return (
    <>
        <main className="flex-1 p-6 grid grid-cols-1 md:grid-cols-3 gap-6 overflow-auto">
            {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-card rounded-xl flex flex-col p-1">
                        <div className="p-4 space-y-2">
                            <Skeleton className="h-6 w-1/2" />
                            <Skeleton className="h-4 w-1/4" />
                        </div>
                        <div className="flex-1 px-4 pb-4 space-y-4">
                           <Skeleton className="h-24 w-full" />
                           <Skeleton className="h-24 w-full" />
                        </div>
                    </div>
                ))
            ) : (
                columns.map((col) => (
                    <div key={col.id} className="bg-card rounded-xl flex flex-col p-1">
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
                        <div className="flex-1 px-4 pb-4 overflow-y-auto">
                            {col.tasks.map((task) => (
                                <TaskCard key={task.id} task={task} onMoveTask={handleMoveTask} onDeleteTask={handleDeleteTask}/>
                            ))}
                             {col.tasks.length === 0 && (
                                <div className="text-center text-sm text-muted-foreground py-10">
                                    Nenhuma tarefa aqui.
                                </div>
                            )}
                        </div>
                    </div>
                ))
            )}
      </main>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
                <Button className="fixed bottom-24 right-6 bg-primary hover:bg-primary/90 text-primary-foreground rounded-full w-16 h-16 shadow-lg z-30">
                    <Plus className="h-8 w-8" />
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
                            <Combobox
                                items={tags}
                                value={newTaskTag}
                                onSelect={setNewTaskTag}
                                onDelete={handleDeleteSelectableItem}
                                placeholder="Selecione uma tag"
                                notFoundMessage="Pressione Enter para adicionar:"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="assignee" className="text-right">Responsável</Label>
                        <div className="col-span-3">
                           <Combobox
                                items={assignees}
                                value={newTaskAssignee}
                                onSelect={setNewTaskAssignee}
                                onDelete={handleDeleteSelectableItem}
                                placeholder="Selecione um responsável"
                                notFoundMessage="Pressione Enter para adicionar:"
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
    </>
  );
}
