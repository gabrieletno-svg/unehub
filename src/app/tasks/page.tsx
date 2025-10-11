'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DragDropContext, Droppable, Draggable, type DropResult } from 'react-beautiful-dnd';
import { useTaskStore } from '@/hooks/use-task-store';
import { Plus, UserPlus, CheckCircle, Target, Loader2, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { Tarefa as Task, Quadro as Column } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useUser } from '@/firebase';

// --- Sub-components ---

const TaskCard = React.memo(({ task, index, isDragDisabled }: { task: Task; index: number, isDragDisabled: boolean }) => {
  const { user: currentUser } = useUser();
  if (!task) return null;

  return (
    <Draggable draggableId={task.id} index={index} isDragDisabled={isDragDisabled}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={cn(
            'mb-3 rounded-lg bg-card p-3 shadow-sm border border-border/50',
            snapshot.isDragging && 'ring-2 ring-primary'
          )}
        >
          <h4 className="font-semibold text-sm text-foreground">{task.title}</h4>
          
          {task.assignedTo && (
              <div className="mt-3 flex items-center justify-end">
                <Avatar className="h-6 w-6">
                  {/* In a real app, you would fetch user data to show image/initials */}
                  <AvatarImage src={undefined} />
                  <AvatarFallback className="text-xs bg-muted-foreground/20">{task.assignedTo.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
              </div>
          )}
        </div>
      )}
    </Draggable>
  );
});
TaskCard.displayName = 'TaskCard';


const AddCardForm = ({ onAdd, onCancel, isAdding }: { onAdd: (title: string) => void, onCancel: () => void, isAdding: boolean }) => {
    const [title, setTitle] = useState('');
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        textareaRef.current?.focus();
    }, []);

    const handleAdd = () => {
        if (title.trim()) {
            onAdd(title.trim());
            setTitle('');
        }
    };
    
    return (
        <div className="p-1">
            <Textarea 
                ref={textareaRef}
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Insira um título para este cartão..."
                className="mb-2 bg-card border-border/80"
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAdd())}
                onBlur={onCancel}
                disabled={isAdding}
            />
            <div className="flex items-center gap-2">
                <Button onClick={handleAdd} size="sm" disabled={isAdding || !title.trim()}>
                    {isAdding && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                    Adicionar Cartão
                </Button>
                <Button variant="ghost" size="sm" onClick={onCancel} disabled={isAdding}>Cancelar</Button>
            </div>
        </div>
    )
}

const TaskColumn = React.memo(({ column, tasks, onAddTask, isSubmitting }: { column: Column; tasks: Task[]; onAddTask: (columnId: string, title: string) => Promise<void>, isSubmitting: boolean }) => {
  const [isAdding, setIsAdding] = useState(false);
  
  const handleAddCard = useCallback(async (title: string) => {
      try {
        await onAddTask(column.id, title);
        setIsAdding(false);
      } catch (error) {
        // Error is handled in the parent component
      }
  }, [column.id, onAddTask]);

  return (
    <div className="w-80 flex-shrink-0 bg-accent/40 rounded-xl">
      <div className="flex items-center justify-between p-3 mb-2">
        <h3 className="font-semibold text-foreground px-1">{column.name}</h3>
      </div>

       <div className="px-3 h-full">
        <Droppable droppableId={column.id} type="TASK" isDropDisabled={isSubmitting}>
            {(provided, snapshot) => (
            <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={cn(
                'min-h-[100px] rounded-lg transition-colors',
                snapshot.isDraggingOver && 'bg-primary/10'
                )}
            >
                {tasks.map((task, index) => <TaskCard key={task.id} task={task} index={index} isDragDisabled={isSubmitting} />)}
                {provided.placeholder}
            </div>
            )}
        </Droppable>
        
        {isAdding ? (
            <AddCardForm onAdd={handleAddCard} onCancel={() => setIsAdding(false)} isAdding={isSubmitting}/>
        ) : (
            <Button variant="ghost" className="w-full justify-start mt-2" onClick={() => setIsAdding(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Adicionar um cartão
            </Button>
        )}
       </div>
    </div>
  );
});
TaskColumn.displayName = 'TaskColumn';

const AddColumnForm = ({ onAdd, onCancel, isAdding }: { onAdd: (title: string) => void, onCancel: () => void, isAdding: boolean }) => {
    const [title, setTitle] = useState('');
    const inputRef = React.useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const handleAdd = () => {
        if (title.trim()) {
            onAdd(title.trim());
            setTitle('');
        }
    };

    return (
        <div className="w-80 flex-shrink-0 bg-accent/40 rounded-xl p-3 space-y-2">
            <Input
                ref={inputRef}
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Insira o título da lista..."
                className="bg-card"
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAdd())}
                onBlur={onCancel}
                disabled={isAdding}
            />
            <div className="flex items-center gap-2">
                <Button onClick={handleAdd} size="sm" disabled={isAdding || !title.trim()}>
                    {isAdding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Adicionar Lista
                </Button>
                <Button variant="ghost" size="sm" onClick={onCancel} disabled={isAdding}>Cancelar</Button>
            </div>
        </div>
    );
};


// --- Main Page Component ---

export default function TasksPage() {
  const { toast } = useToast();
  const [activeMuralId, setActiveMuralId] = useState<string | null>(null);

  const {
    murais,
    columns,
    tasks,
    isLoading: isLoadingMuralData,
    createMural,
    createQuadro,
    addTask,
    handleColumnDragDrop,
    handleTaskDragDrop,
  } = useTaskStore(activeMuralId);

  const [isClient, setIsClient] = useState(false);
  
  const [isMuralDialogOpen, setIsMuralDialogOpen] = useState(false);
  const [isSubmittingMural, setIsSubmittingMural] = useState(false);
  const [newMuralTitle, setNewMuralTitle] = useState('');

  const [isAddingList, setIsAddingList] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setIsClient(true);
    // Find initial mural, ensuring murais object exists
    if (murais && Object.keys(murais).length > 0 && !activeMuralId) {
        // Select the most recently created mural
        const sortedMurais = Object.values(murais).sort((a,b) => b.createdAt.toMillis() - a.createdAt.toMillis());
        if (sortedMurais.length > 0) {
            setActiveMuralId(sortedMurais[0].id);
        }
    }
  }, [murais, activeMuralId]);

  const activeMural = useMemo(() => (activeMuralId && murais) ? murais[activeMuralId] : null, [murais, activeMuralId]);
  
  const orderedColumns = useMemo(() => {
      if (!columns) return [];
      return Object.values(columns).sort((a, b) => a.orderIndex - b.orderIndex);
  }, [columns]);


  const handleCreateMural = useCallback(async () => {
      if (!newMuralTitle.trim()) {
          toast({ variant: 'destructive', title: 'O nome do mural é obrigatório.'});
          return;
      }
      setIsSubmittingMural(true);
      try {
          const newId = await createMural(newMuralTitle);
          setActiveMuralId(newId); // Set the new mural as active
          toast({ title: `Mural "${newMuralTitle}" criado com sucesso!`});
          setNewMuralTitle('');
          setIsMuralDialogOpen(false);
      } catch (error) {
          console.error("Error creating mural:", error);
          toast({ variant: 'destructive', title: 'Erro ao criar mural.'});
      } finally {
          setIsSubmittingMural(false);
      }
  }, [newMuralTitle, createMural, toast]);
  
  const handleAddTask = useCallback(async (columnId: string, title: string) => {
    if (!activeMuralId) return;
    setIsSubmitting(true);
    try {
        await addTask(activeMuralId, columnId, title);
        toast({ title: "Tarefa adicionada!" });
    } catch (e) {
        console.error("Error adding task:", e);
        toast({ variant: 'destructive', title: 'Erro ao adicionar tarefa' });
    } finally {
        setIsSubmitting(false);
    }
  }, [activeMuralId, addTask, toast]);
  
  const handleAddColumn = useCallback(async (title: string) => {
    if (!activeMuralId) return;
    setIsSubmitting(true);
    try {
        await createQuadro(activeMuralId, title);
        toast({ title: `Lista "${title}" adicionada!`});
        setIsAddingList(false);
    } catch (e) {
        console.error("Error adding column:", e);
        toast({ variant: 'destructive', title: 'Erro ao adicionar lista.' });
    } finally {
        setIsSubmitting(false);
    }
  }, [activeMuralId, createQuadro, toast]);


  const onDragEnd = useCallback((result: DropResult) => {
    const { destination, source, draggableId, type } = result;
    if (!destination || !activeMuralId) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    
    if (type === 'COLUMN') {
        const newColumnOrder = Array.from(orderedColumns.map(c => c.id));
        const [moved] = newColumnOrder.splice(source.index, 1);
        newColumnOrder.splice(destination.index, 0, moved);
        handleColumnDragDrop(activeMuralId, newColumnOrder);
    }

    if (type === 'TASK' && columns) {
        const start = columns[source.droppableId];
        const finish = columns[destination.droppableId];

        if (start && finish) {
             handleTaskDragDrop(activeMuralId, draggableId, source.droppableId, destination.droppableId, destination.index);
        }
    }
  }, [activeMuralId, orderedColumns, columns, handleColumnDragDrop, handleTaskDragDrop]);
  
  if (!isClient) {
    return (
        <div className="flex flex-col h-full overflow-hidden bg-background p-8">
            <Skeleton className="h-10 w-64 rounded-lg mb-8"/>
            <div className="flex gap-4 items-start h-full py-4">
                 {[1,2,3].map(i => (
                    <div key={i} className="w-80 flex-shrink-0">
                        <Skeleton className="h-8 w-full mb-4"/>
                        <Skeleton className="h-24 w-full mb-3"/>
                        <Skeleton className="h-16 w-full mb-3"/>
                    </div>
                ))}
            </div>
        </div>
    )
  }

  const renderContent = () => {
    if (isLoadingMuralData) {
        return (
             <div className="flex items-center justify-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
             </div>
        )
    }

    if (!activeMuralId) {
        return (
            <div className="flex flex-col items-center justify-center text-center text-muted-foreground rounded-lg p-8 h-full">
                <LayoutDashboard className="h-12 w-12 mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-4">Bem-vindo ao seu Mural</h3>
                <p className="text-sm max-w-sm mx-auto">Nenhum mural encontrado. Comece por criar o seu primeiro mural para organizar projetos, tarefas e ideias.</p>
            </div>
        )
    }

    return (
        <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId="all-columns" direction="horizontal" type="COLUMN" isDropDisabled={isSubmitting}>
              {(provided) => (
                <div
                  className="flex gap-4 items-start h-full py-4"
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                >
                  {orderedColumns.map((col, index) => {
                    const columnTasks = (tasks && Object.values(tasks).filter(
                      (t) => t.boardId === col.id
                    )) || [];
                    return (
                      <Draggable key={col.id} draggableId={col.id} index={index} isDragDisabled={isSubmitting}>
                        {(provided) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                          >
                            <TaskColumn
                              column={col}
                              tasks={columnTasks}
                              onAddTask={handleAddTask}
                              isSubmitting={isSubmitting}
                            />
                          </div>
                        )}
                      </Draggable>
                    );
                  })}
                  {provided.placeholder}
                   {isAddingList ? (
                      <AddColumnForm onAdd={handleAddColumn} onCancel={() => setIsAddingList(false)} isAdding={isSubmitting} />
                  ) : (
                      <Button
                          variant="outline"
                          className="w-80 flex-shrink-0 justify-start h-12 bg-primary/5 hover:bg-primary/10 border-dashed"
                          onClick={() => setIsAddingList(true)}
                      >
                          <Plus className="h-4 w-4 mr-2" />
                          Adicionar uma lista
                      </Button>
                  )}
                </div>
              )}
            </Droppable>
          </DragDropContext>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      <div className="p-4 md:p-6 lg:p-8 flex-shrink-0 flex flex-col">
        <header className="mb-6 flex justify-between items-center">
            <h1 className="text-3xl font-bold text-foreground">
                {activeMural ? activeMural.name : "Mural de Tarefas"}
            </h1>
            <Dialog open={isMuralDialogOpen} onOpenChange={setIsMuralDialogOpen}>
                <DialogTrigger asChild>
                    <Button><Plus className="w-4 h-4 mr-2"/> Novo Mural</Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Criar Novo Mural de Tarefas</DialogTitle>
                        <DialogDescription>Dê um nome para o seu novo mural.</DialogDescription>
                    </DialogHeader>
                    <div className='py-4 space-y-4'>
                        <div>
                            <Label htmlFor="mural-title">Nome do Mural *</Label>
                            <Input 
                                id="mural-title"
                                value={newMuralTitle}
                                onChange={(e) => setNewMuralTitle(e.target.value)}
                                placeholder='Ex: Projeto Phoenix'
                                className="mt-2"
                                disabled={isSubmittingMural}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild><Button variant="ghost" disabled={isSubmittingMural}>Cancelar</Button></DialogClose>
                        <Button onClick={handleCreateMural} disabled={isSubmittingMural || !newMuralTitle.trim()}>
                            {isSubmittingMural && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                            {isSubmittingMural ? 'A Criar...' : 'Criar Mural'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </header>
        
        <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4 -mx-4 px-4 bg-accent/20 rounded-lg">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
