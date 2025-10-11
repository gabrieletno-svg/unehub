'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DragDropContext, Droppable, Draggable, type DropResult } from 'react-beautiful-dnd';
import { useTaskStore } from '@/hooks/use-task-store';
import { Plus, UserPlus, Circle, CheckCircle, Target, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { Task, Column, ColumnId, BoardVisibility } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useUser } from '@/firebase';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collection, query, where, orderBy, getDocs, limit } from 'firebase/firestore';


// --- Sub-components ---

const TaskCard = React.memo(({ task, index, onAssign, onToggleStatus }: { task: Task; index: number; onAssign: () => void; onToggleStatus: () => void; }) => {
  const { user: currentUser } = useUser();
  if (!task) return null;

  const isAssignedToMe = task.assignee === currentUser?.displayName;

  return (
    <Draggable draggableId={task.id} index={index}>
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
          <div className="flex justify-between items-start">
             <div className="flex items-center gap-2 flex-grow pr-2">
               {task.assignee && (
                <div
                  className={cn('w-2 h-2 rounded-full flex-shrink-0', {
                    'bg-red-500': task.status === 'todo',
                    'bg-blue-500': task.status === 'in-progress',
                    'bg-green-500': task.status === 'done',
                  })}
                ></div>
              )}
              <h4 className="font-semibold text-sm text-foreground">{task.title}</h4>
            </div>
            {task.assignee ? (
              isAssignedToMe && (
                <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" onClick={onToggleStatus}>
                  {task.status === 'done' ? (
                    <CheckCircle className="h-5 w-5 text-primary" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                </Button>
              )
            ) : (
              <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" onClick={onAssign}>
                <UserPlus className="h-5 w-5 text-muted-foreground hover:text-primary" />
              </Button>
            )}
          </div>
          
          {task.assignee && (
              <div className="mt-3 flex items-center justify-end">
                <Avatar className="h-6 w-6">
                  <AvatarFallback className="text-xs bg-muted-foreground/20">{task.assignee.charAt(0)}</AvatarFallback>
                </Avatar>
              </div>
          )}
        </div>
      )}
    </Draggable>
  );
});
TaskCard.displayName = 'TaskCard';


const AddCardForm = ({ onAdd, onCancel, isFirstTask = false, isAdding }: { onAdd: (title: string) => void, onCancel: () => void, isFirstTask?: boolean, isAdding: boolean }) => {
    const [title, setTitle] = useState('');
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        textareaRef.current?.focus();
    }, []);

    const handleAdd = () => {
        if (title.trim()) {
            onAdd(title.trim());
            setTitle(''); // Reset after adding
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
                {!isFirstTask && <Button variant="ghost" size="sm" onClick={onCancel} disabled={isAdding}>Cancelar</Button>}
            </div>
        </div>
    )
}

const AddListForm = ({ onAdd, onCancel, isAdding }: { onAdd: (title: string) => void, onCancel: () => void, isAdding: boolean }) => {
  const [title, setTitle] = useState('');
  const inputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleAdd = () => {
    if (title.trim()) {
      onAdd(title.trim());
    }
  };

  return (
    <div className="w-80 flex-shrink-0 bg-accent/40 rounded-xl p-2">
      <Input
        ref={inputRef}
        value={title}
        onChange={e => setTitle(e.target.value)}
        placeholder="Insira o título da lista..."
        className="mb-2 bg-card border-border/80"
        onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAdd())}
        onBlur={onCancel}
        disabled={isAdding}
      />
      <div className="flex items-center gap-2">
        <Button onClick={handleAdd} size="sm" disabled={isAdding || !title.trim()}>
            {isAdding && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
            Adicionar Lista
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onCancel} disabled={isAdding}>
          <Plus className="h-4 w-4 rotate-45" />
        </Button>
      </div>
    </div>
  );
};


const TaskColumn = React.memo(({ column, tasks, onAddTask, onAssignTask, onToggleTaskStatus }: { column: Column; tasks: Task[]; onAddTask: (columnId: ColumnId, title: string) => Promise<void>, onAssignTask: (taskId: string) => void; onToggleTaskStatus: (taskId: string, currentStatus: Task['status']) => void; }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const handleAddCard = useCallback(async (title: string) => {
      setIsSubmitting(true);
      try {
        await onAddTask(column.id, title);
        setIsAdding(false);
      } catch (error) {
        // Toast for error is handled in the parent
      } finally {
        setIsSubmitting(false);
      }
  }, [column.id, onAddTask]);

  return (
    <div className="w-80 flex-shrink-0 bg-accent/40 rounded-xl">
      <div className="flex items-center justify-between p-3 mb-2">
        <h3 className="font-semibold text-foreground px-1">{column.title}</h3>
      </div>

       <div className="px-3 h-full">
        <Droppable droppableId={column.id} type="TASK">
            {(provided, snapshot) => (
            <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={cn(
                'min-h-[100px] rounded-lg transition-colors',
                snapshot.isDraggingOver && 'bg-primary/10'
                )}
            >
                {tasks.map((task, index) => (
                    <TaskCard 
                        key={task.id} 
                        task={task} 
                        index={index} 
                        onAssign={() => onAssignTask(task.id)}
                        onToggleStatus={() => onToggleTaskStatus(task.id, task.status)}
                    />
                ))}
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


// --- Main Page Component ---

export default function TasksPage() {
  const { firestore: db, user: currentUser, isAuthReady } = useFirebase();
  const { toast } = useToast();
  
  const [isClient, setIsClient] = useState(false);
  const [isFindingBoard, setIsFindingBoard] = useState(true);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);

  const [isQuadroDialogOpen, setIsQuadroDialogOpen] = useState(false);
  const [isSubmittingQuadro, setIsSubmittingQuadro] = useState(false);
  const [newQuadroTitle, setNewQuadroTitle] = useState('');
  const [newQuadroVisibility, setNewQuadroVisibility] = useState<BoardVisibility>('private');
  
  const [isAddingList, setIsAddingList] = useState(false);
  const [isSubmittingList, setIsSubmittingList] = useState(false);
  
  // O hook agora é apenas responsável por carregar dados do boardId ativo
  const { quadro, columns, tasks, isLoading, moveTask, addTask, updateTask, createQuadro, updateTaskStatus, addColumn } = useTaskStore(activeBoardId);
  
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Lógica para encontrar o quadro inicial movida para o componente
  useEffect(() => {
    if (!isAuthReady || !db || !currentUser) {
      if (isAuthReady) setIsFindingBoard(false);
      return;
    }

    const findInitialBoard = async () => {
      setIsFindingBoard(true);
      try {
        const boardsQuery = query(
          collection(db, 'boards'),
          where('creatorId', '==', currentUser.uid),
          orderBy('createdAt', 'desc'),
          limit(1)
        );
        const querySnapshot = await getDocs(boardsQuery);
        if (!querySnapshot.empty) {
          const firstBoard = querySnapshot.docs[0];
          setActiveBoardId(firstBoard.id);
        }
      } catch (e) {
        console.error("Error finding user board:", e);
        toast({ variant: 'destructive', title: 'Erro ao carregar quadros.' });
      } finally {
        setIsFindingBoard(false);
      }
    };

    findInitialBoard();
  }, [isAuthReady, currentUser, db, toast]);
  
  const handleCreateQuadro = useCallback(async () => {
      if (!newQuadroTitle.trim()) {
          toast({ variant: 'destructive', title: 'O título do quadro é obrigatório.'});
          return;
      }
      setIsSubmittingQuadro(true);
      try {
          const newBoardId = await createQuadro(newQuadroTitle, newQuadroVisibility);
          if (newBoardId) {
             setActiveBoardId(newBoardId); // <<< CORREÇÃO CRÍTICA
             toast({ title: `Quadro "${newQuadroTitle}" criado com sucesso!`});
             setNewQuadroTitle('');
             setNewQuadroVisibility('private');
             setIsQuadroDialogOpen(false);
          } else {
             throw new Error("A criação do quadro não retornou um ID.");
          }
      } catch (error) {
          console.error("Error creating quadro:", error);
          toast({ variant: 'destructive', title: 'Erro ao criar quadro.'});
      } finally {
          setIsSubmittingQuadro(false);
      }
  }, [newQuadroTitle, newQuadroVisibility, createQuadro, toast]);

  const handleAddColumn = useCallback(async (title: string) => {
    if (!title.trim() || !quadro) return;
    setIsSubmittingList(true);
    try {
      await addColumn(title);
      toast({ title: `Lista "${title}" adicionada.` });
      setIsAddingList(false);
    } catch (error) {
      console.error("Error adding column:", error);
      toast({ variant: 'destructive', title: 'Erro ao adicionar lista.' });
    } finally {
        setIsSubmittingList(false);
    }
  }, [quadro, addColumn, toast]);

  const onDragEnd = useCallback((result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    moveTask(draggableId, source, destination).catch(err => {
        console.error("Error moving task:", err);
        toast({ variant: 'destructive', title: 'Erro ao mover tarefa.' });
    });
  }, [moveTask, toast]);
  
  const handleAssignTask = useCallback(async (taskId: string) => {
    if (!currentUser) return;
    try {
        await updateTask(taskId, { assignee: currentUser.displayName || 'Utilizador', status: 'todo' });
        toast({ title: "Tarefa assumida!", description: "A tarefa foi marcada como 'A Fazer' para si." });
    } catch(e) {
        console.error("Error assigning task:", e);
        toast({ variant: "destructive", title: "Erro ao assumir tarefa." });
    }
  }, [currentUser, updateTask, toast]);

  const handleToggleTaskStatus = useCallback(async (taskId: string, currentStatus: Task['status']) => {
    try {
        await updateTaskStatus(taskId, currentStatus);
        const newStatusTitle = currentStatus === 'done' ? 'Em Progresso' : 'Concluído';
        toast({ title: `Tarefa movida para '${newStatusTitle}'`});
    } catch(e) {
        console.error("Error toggling task status:", e);
        toast({ variant: "destructive", title: "Erro ao atualizar tarefa." });
    }
  }, [updateTaskStatus, toast]);

  const handleAddTask = useCallback(async (columnId: ColumnId, title: string) => {
      if (!quadro) return;
      try {
        await addTask(columnId, title);
        toast({ title: `Tarefa "${title}" adicionada!`});
      } catch (error) {
        console.error("Error adding task:", error);
        toast({ variant: 'destructive', title: 'Erro ao adicionar tarefa.'});
      }
  }, [quadro, addTask, toast]);

  const orderedColumns = useMemo(() => quadro?.columnOrder?.map(id => columns.find(c => c.id === id)).filter(Boolean) as Column[] || [], [quadro, columns]);
  
  const {myTasksTodo, myTasksInProgress, myTasksDone} = useMemo(() => {
    const tasksArray = Object.values(tasks);
    const myTasks = tasksArray.filter(task => task.assignee === currentUser?.displayName);
    return {
        myTasksTodo: myTasks.filter(t => t.status === 'todo'),
        myTasksInProgress: myTasks.filter(t => t.status === 'in-progress'),
        myTasksDone: myTasks.filter(t => t.status === 'done')
    };
  }, [tasks, currentUser]);

  // Combined loading state
  const isContentLoading = isLoading || isFindingBoard;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      <div className="p-4 md:p-6 lg:p-8 flex-shrink-0">
        <header className="mb-6">
            {isContentLoading && !quadro ? (
              <Skeleton className="h-10 w-64 rounded-lg"/>
            ) : quadro ? (
              <h1 className="text-3xl font-bold text-foreground">
                  {quadro.title}
              </h1>
            ) : null}
        </header>

         {isClient && !isContentLoading && quadro && (
            <div className="border-t border-border bg-background/95 backdrop-blur-sm py-4 mb-4">
              <div className="flex items-center gap-2 mb-4">
                <Target className="w-6 h-6 text-primary"/>
                <h2 className="text-xl font-semibold">O Meu Quadro de Produtividade</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className='bg-card/50 rounded-lg p-3'>
                      <h3 className='font-semibold mb-2 px-1 text-sm text-red-500'>A Fazer ({myTasksTodo.length})</h3>
                      <div className='space-y-2'>
                          {myTasksTodo.length > 0 ? myTasksTodo.map(task => (
                              <div key={task.id} className="flex items-center gap-2 p-2 bg-card rounded-md shadow-sm text-sm">
                                  <span className="flex-grow">{task.title}</span>
                              </div>
                          )) : <p className="text-xs text-muted-foreground p-2">Nenhuma tarefa.</p>}
                      </div>
                  </div>
                  <div className='bg-card/50 rounded-lg p-3'>
                      <h3 className='font-semibold mb-2 px-1 text-sm text-blue-500'>Em Progresso ({myTasksInProgress.length})</h3>
                      <div className='space-y-2'>
                          {myTasksInProgress.length > 0 ? myTasksInProgress.map(task => (
                              <div key={task.id} className="flex items-center gap-2 p-2 bg-card rounded-md shadow-sm text-sm">
                                  <span className="flex-grow">{task.title}</span>
                              </div>
                          )) : <p className="text-xs text-muted-foreground p-2">Nenhuma tarefa.</p>}
                      </div>
                  </div>
                  <div className='bg-card/50 rounded-lg p-3'>
                      <h3 className='font-semibold mb-2 px-1 text-sm text-green-500'>Concluído ({myTasksDone.length})</h3>
                      <div className='space-y-2'>
                          {myTasksDone.length > 0 ? myTasksDone.map(task => (
                              <div key={task.id} className="flex items-center gap-2 p-2 bg-card rounded-md shadow-sm text-sm text-muted-foreground">
                                  <span className="flex-grow line-through">{task.title}</span>
                              </div>
                          )) : <p className="text-xs text-muted-foreground p-2">Nenhuma tarefa.</p>}
                      </div>
                  </div>
              </div>
            </div>
         )}
        
        {isClient && (
          <DragDropContext onDragEnd={onDragEnd}>
              <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4 -mx-4 px-4 bg-accent/20 rounded-lg">
                  <div className="flex gap-4 items-start h-full py-4">
                      {isContentLoading ? (
                          [1,2,3].map(i => (
                              <div key={i} className="w-80 flex-shrink-0">
                                  <Skeleton className="h-8 w-full mb-4"/>
                                  <Skeleton className="h-24 w-full mb-3"/>
                                  <Skeleton className="h-24 w-full mb-3"/>
                              </div>
                          ))
                      ) : orderedColumns.length > 0 ? (
                          orderedColumns.map(col => {
                              if (!col) return null; // Safety check
                              const columnTasks = col.taskIds.map(taskId => tasks[taskId]).filter(Boolean);
                              return (
                                <TaskColumn 
                                    key={col.id} 
                                    column={col} 
                                    tasks={columnTasks} 
                                    onAddTask={handleAddTask}
                                    onAssignTask={handleAssignTask}
                                    onToggleTaskStatus={handleToggleTaskStatus}
                                />
                              );
                          })
                      ) : !isContentLoading && quadro && orderedColumns.length === 0 ? (
                         <div className="flex flex-col items-center justify-center text-center text-muted-foreground rounded-lg border-2 border-dashed bg-card/50 p-8 h-full w-80 flex-shrink-0">
                            <h3 className="text-lg font-semibold text-foreground mb-4">Este quadro ainda não tem listas</h3>
                            <p className="text-sm max-w-sm mx-auto">Comece por adicionar a sua primeira lista (ex: "A Fazer").</p>
                            {isAddingList ? (
                                <div className='w-full mt-4'>
                                    <AddListForm onAdd={handleAddColumn} onCancel={() => setIsAddingList(false)} isAdding={isSubmittingList} />
                                </div>
                            ) : (
                                <Button className="mt-6" variant="outline" onClick={() => setIsAddingList(true)}>
                                    <Plus className="h-4 w-4 mr-2"/>
                                    Adicionar uma lista
                                </Button>
                            )}
                        </div>
                      )
                      : !isContentLoading && !quadro && (
                        <div className="flex flex-col items-center justify-center text-center text-muted-foreground rounded-lg border-2 border-dashed bg-card/50 p-8 h-full w-full">
                           <h3 className="text-lg font-semibold text-foreground mb-4">Bem-vindo ao seu Mural</h3>
                            <p className="text-sm max-w-sm mx-auto">Comece por criar o seu primeiro quadro para organizar projetos, tarefas e ideias.</p>
                            <Dialog open={isQuadroDialogOpen} onOpenChange={setIsQuadroDialogOpen}>
                                <DialogTrigger asChild>
                                     <Button className="mt-6">
                                        <Plus className="h-4 w-4 mr-2"/>
                                        Criar Novo Quadro
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Criar Novo Quadro</DialogTitle>
                                        <DialogDescription>Dê um nome e defina a visibilidade para o seu novo novo quadro.</DialogDescription>
                                    </DialogHeader>
                                    <div className='py-4 space-y-4'>
                                        <div>
                                            <Label htmlFor="board-title">Título do quadro *</Label>
                                            <Input 
                                                id="board-title"
                                                value={newQuadroTitle}
                                                onChange={(e) => setNewQuadroTitle(e.target.value)}
                                                placeholder='Ex: Marketing Q3'
                                                className="mt-2"
                                                disabled={isSubmittingQuadro}
                                            />
                                        </div>
                                        <div>
                                            <Label htmlFor="board-visibility">Visibilidade</Label>
                                            <Select value={newQuadroVisibility} onValueChange={(value) => setNewQuadroVisibility(value as BoardVisibility)} disabled={isSubmittingQuadro}>
                                                <SelectTrigger id="board-visibility" className="mt-2">
                                                    <SelectValue placeholder="Selecione a visibilidade" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="private">Particular</SelectItem>
                                                    <SelectItem value="workspace">Área de Trabalho</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <DialogClose asChild><Button variant="ghost" disabled={isSubmittingQuadro}>Cancelar</Button></DialogClose>
                                        <Button onClick={handleCreateQuadro} disabled={isSubmittingQuadro}>
                                            {isSubmittingQuadro && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                            {isSubmittingQuadro ? 'A Criar...' : 'Criar'}
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                      )}

                        {quadro && orderedColumns.length > 0 && (
                          <div className='flex-shrink-0'>
                            {isAddingList ? (
                              <AddListForm
                                onAdd={handleAddColumn}
                                onCancel={() => setIsAddingList(false)}
                                isAdding={isSubmittingList}
                              />
                            ) : (
                              <Button
                                variant="outline"
                                className="w-80 bg-card/80 hover:bg-accent"
                                onClick={() => setIsAddingList(true)}
                              >
                                <Plus className="h-4 w-4 mr-2" />
                                Adicionar outra lista
                              </Button>
                            )}
                          </div>
                        )}

                  </div>
              </div>
          </DragDropContext>
        )}
      </div>
    </div>
  );
}
