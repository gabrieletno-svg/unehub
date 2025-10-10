
'use client';

import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable, type DropResult } from 'react-beautiful-dnd';
import { useTaskStore } from '@/hooks/use-task-store';
import { MoreHorizontal, Plus, UserPlus, Circle, CheckCircle, Target, BrainCircuit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { Task, Column, ColumnId } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/auth-context';

// --- Sub-components ---

const TaskCard = ({ task, index, onAssign, onToggleStatus }: { task: Task; index: number; onAssign: () => void; onToggleStatus: () => void; }) => {
  const { currentUser } = useAuth();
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
              isAssignedToMe ? (
                <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" onClick={onToggleStatus}>
                  {task.status === 'done' ? (
                    <CheckCircle className="h-5 w-5 text-primary" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                </Button>
              ) : (
                <div/>
              )
            ) : (
              <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" onClick={onAssign}>
                <UserPlus className="h-5 w-5 text-muted-foreground hover:text-primary" />
              </Button>
            )}
          </div>
          
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-muted-foreground">
               {/* Futuro local para data e outros ícones */}
            </div>
            {task.assignee && (
              <Avatar className="h-6 w-6">
                <AvatarFallback className="text-xs bg-muted-foreground/20">{task.assignee.charAt(0)}</AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>
      )}
    </Draggable>
  );
};


const AddTaskForm = ({ onAdd, onCancel }: { onAdd: (title: string) => void, onCancel: () => void }) => {
    const [title, setTitle] = useState('');
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        textareaRef.current?.focus();
    }, []);

    const handleAdd = () => {
        if (title.trim()) {
            onAdd(title.trim());
            setTitle('');
            onCancel();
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
            />
            <div className="flex items-center gap-2">
                <Button onClick={handleAdd} size="sm">Adicionar Cartão</Button>
                <Button variant="ghost" size="sm" onClick={onCancel}>Cancelar</Button>
            </div>
        </div>
    )
}

const TaskColumn = ({ column, tasks, onAddTask, onAssignTask, onToggleTaskStatus }: { column: Column; tasks: Task[]; onAddTask: (columnId: ColumnId, title: string) => void, onAssignTask: (taskId: string) => void; onToggleTaskStatus: (taskId: string, currentStatus: Task['status']) => void; }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);
  
  const handleAdd = (title: string) => {
      onAddTask(column.id, title);
      setIsAdding(false);
  }

  return (
    <div className="w-80 flex-shrink-0 bg-accent/40 rounded-xl">
      <div className="flex items-center justify-between p-3 mb-2">
        <h3 className="font-semibold text-foreground px-1">{column.title}</h3>
        <Button variant="ghost" size="icon" className="h-7 w-7">
            <MoreHorizontal className="w-5 h-5 text-muted-foreground" />
        </Button>
      </div>

       <div className="px-3 h-full">
        <Droppable droppableId={column.id} type="TASK" isDropDisabled={!isClient}>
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
            <AddTaskForm onAdd={handleAdd} onCancel={() => setIsAdding(false)}/>
        ) : (
            <Button variant="ghost" className="w-full justify-start mt-2" onClick={() => setIsAdding(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Adicionar um cartão
            </Button>
        )}
       </div>
    </div>
  );
};


// --- Main Page Component ---

export default function TasksPage() {
  const { board, columns, tasks, isLoading, moveTask, addTask, updateTask, createBoard, updateTaskStatus } = useTaskStore('default');
  const { currentUser } = useAuth();
  const [isClient, setIsClient] = useState(false);
  const [isBoardDialogOpen, setIsBoardDialogOpen] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    setIsClient(true);
  }, []);
  
  const handleCreateBoard = async () => {
      if (!newBoardTitle.trim()) {
          toast({ variant: 'destructive', title: 'O título do mural é obrigatório.'});
          return;
      }
      try {
          await createBoard(newBoardTitle);
          toast({ title: `Mural "${newBoardTitle}" criado com sucesso!`});
          setNewBoardTitle('');
          setIsBoardDialogOpen(false);
      } catch (error) {
          console.error("Error creating board:", error);
          toast({ variant: 'destructive', title: 'Erro ao criar mural.'});
      }
  }

  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    moveTask(draggableId, source, destination);
  };
  
  const handleAssignTask = async (taskId: string) => {
    if (!currentUser) return;
    try {
        await updateTask(taskId, { assignee: currentUser.displayName || 'Utilizador', status: 'todo' });
        toast({ title: "Tarefa assumida!", description: "A tarefa foi movida para o seu quadro 'A Fazer'." });
    } catch(e) {
        toast({ variant: "destructive", title: "Erro ao assumir tarefa." });
    }
  }

  const handleToggleTaskStatus = async (taskId: string, currentStatus: Task['status']) => {
    try {
        await updateTaskStatus(taskId, currentStatus);
        const newStatus = currentStatus === 'done' ? 'in-progress' : 'done';
        toast({ title: `Tarefa movida para '${newStatus === 'done' ? 'Concluído' : 'Em Progresso'}'`});
    } catch(e) {
        toast({ variant: "destructive", title: "Erro ao atualizar tarefa." });
    }
  }
  
  const orderedColumns = board?.columnOrder?.map(id => columns.find(c => c.id === id)).filter(Boolean) as Column[] || [];
  const tasksArray = React.useMemo(() => Object.values(tasks), [tasks]);
  const myTasks = React.useMemo(() => tasksArray.filter(task => task.assignee === currentUser?.displayName), [tasksArray, currentUser]);
  const myTasksTodo = React.useMemo(() => myTasks.filter(t => t.status === 'todo'), [myTasks]);
  const myTasksInProgress = React.useMemo(() => myTasks.filter(t => t.status === 'in-progress'), [myTasks]);
  const myTasksDone = React.useMemo(() => myTasks.filter(t => t.status === 'done'), [myTasks]);

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      <div className="p-4 md:p-6 lg:p-8">
        <header className="mb-6">
            {isLoading && !board ? (
              <Skeleton className="h-10 w-64 rounded-lg"/>
            ) : board ? (
              <h1 className="text-3xl font-bold text-foreground">
                  {board?.title}
              </h1>
            ) : null}
        </header>
        
        {isClient && (
          <DragDropContext onDragEnd={onDragEnd}>
              <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4 -mx-4 px-4">
                  <div className="flex gap-4 items-start h-full">
                      {isLoading ? (
                          [1,2,3].map(i => (
                              <div key={i} className="w-80 flex-shrink-0">
                                  <Skeleton className="h-8 w-full mb-4"/>
                                  <Skeleton className="h-24 w-full mb-3"/>
                                  <Skeleton className="h-24 w-full mb-3"/>
                              </div>
                          ))
                      ) : orderedColumns.length > 0 ? (
                          orderedColumns.map(col => {
                              const columnTasks = col.taskIds.map(taskId => tasks[taskId]).filter(Boolean);
                              return (
                                <TaskColumn 
                                    key={col.id} 
                                    column={col} 
                                    tasks={columnTasks} 
                                    onAddTask={addTask}
                                    onAssignTask={handleAssignTask}
                                    onToggleTaskStatus={handleToggleTaskStatus}
                                />
                              );
                          })
                      ) : !isLoading && (
                        <div className="flex flex-col items-center justify-center text-center text-muted-foreground rounded-lg border-2 border-dashed bg-card/50 p-8 h-full w-full">
                            <BrainCircuit className="h-12 w-12 mb-4" />
                            <h3 className="text-lg font-semibold text-foreground">Bem-vindo ao seu espaço de trabalho</h3>
                            <p className="text-sm max-w-sm mx-auto">Comece por criar o seu primeiro mural para organizar projetos, tarefas e ideias.</p>
                            <Dialog open={isBoardDialogOpen} onOpenChange={setIsBoardDialogOpen}>
                                <DialogTrigger asChild>
                                     <Button className="mt-6">
                                        <Plus className="h-4 w-4 mr-2"/>
                                        Criar Novo Mural
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Criar Novo Mural</DialogTitle>
                                        <DialogDescription>Dê um nome ao seu novo mural de projeto.</DialogDescription>
                                    </DialogHeader>
                                    <div className='py-4'>
                                        <Label htmlFor='board-title' className="sr-only">Título do Mural</Label>
                                        <Input 
                                            id="board-title"
                                            value={newBoardTitle}
                                            onChange={(e) => setNewBoardTitle(e.target.value)}
                                            placeholder='Ex: Marketing Q3'
                                        />
                                    </div>
                                    <DialogFooter>
                                        <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
                                        <Button onClick={handleCreateBoard}>Criar</Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                      )}

                        {orderedColumns.length > 0 && (
                          <div className='flex-shrink-0'>
                              <Dialog open={isBoardDialogOpen} onOpenChange={setIsBoardDialogOpen}>
                                  <DialogTrigger asChild>
                                      <Button variant="outline" className="w-80 bg-card/80 hover:bg-accent">
                                          <Plus className="h-4 w-4 mr-2"/>
                                          Criar novo mural
                                      </Button>
                                  </DialogTrigger>
                                  <DialogContent>
                                      <DialogHeader>
                                          <DialogTitle>Criar Novo Mural</DialogTitle>
                                          <DialogDescription>Dê um nome ao seu novo mural de projeto.</DialogDescription>
                                      </DialogHeader>
                                      <div className='py-4'>
                                          <Label htmlFor='board-title-dialog' className="sr-only">Título do Mural</Label>
                                          <Input 
                                              id="board-title-dialog"
                                              value={newBoardTitle}
                                              onChange={(e) => setNewBoardTitle(e.target.value)}
                                              placeholder='Ex: Marketing Q3'
                                          />
                                      </div>
                                      <DialogFooter>
                                          <DialogClose asChild><Button variant="ghost">Cancelar</Button></DialogClose>
                                          <Button onClick={handleCreateBoard}>Criar</Button>
                                      </DialogFooter>
                                  </DialogContent>
                              </Dialog>
                          </div>
                        )}
                  </div>
              </div>
          </DragDropContext>
        )}
      </div>
      
       <div className="sticky bottom-0 left-0 right-0 mt-auto border-t border-border bg-background/95 backdrop-blur-sm p-4">
         <div className='max-w-7xl mx-auto'>
            <div className="flex items-center gap-2 mb-4">
               <Target className="w-6 h-6 text-primary"/>
               <h2 className="text-xl font-semibold">Meu Quadro de Produtividade</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className='bg-card/50 rounded-lg p-3'>
                    <h3 className='font-semibold mb-2 px-1'>A Fazer ({myTasksTodo.length})</h3>
                    <div className='space-y-2'>
                        {myTasksTodo.length > 0 ? myTasksTodo.map(task => (
                            <div key={task.id} className="flex items-center gap-2 p-2 bg-card rounded-md shadow-sm text-sm">
                                <div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0"></div>
                                <span className="flex-grow">{task.title}</span>
                            </div>
                        )) : <p className="text-xs text-muted-foreground p-2">Nenhuma tarefa.</p>}
                    </div>
                </div>
                <div className='bg-card/50 rounded-lg p-3'>
                    <h3 className='font-semibold mb-2 px-1'>Em Progresso ({myTasksInProgress.length})</h3>
                     <div className='space-y-2'>
                        {myTasksInProgress.length > 0 ? myTasksInProgress.map(task => (
                            <div key={task.id} className="flex items-center gap-2 p-2 bg-card rounded-md shadow-sm text-sm">
                                <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0"></div>
                                <span className="flex-grow">{task.title}</span>
                            </div>
                        )) : <p className="text-xs text-muted-foreground p-2">Nenhuma tarefa.</p>}
                    </div>
                </div>
                <div className='bg-card/50 rounded-lg p-3'>
                    <h3 className='font-semibold mb-2 px-1'>Concluído ({myTasksDone.length})</h3>
                     <div className='space-y-2'>
                        {myTasksDone.length > 0 ? myTasksDone.map(task => (
                            <div key={task.id} className="flex items-center gap-2 p-2 bg-card rounded-md shadow-sm text-sm text-muted-foreground">
                                <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0"></div>
                                <span className="flex-grow line-through">{task.title}</span>
                            </div>
                        )) : <p className="text-xs text-muted-foreground p-2">Nenhuma tarefa.</p>}
                    </div>
                </div>
            </div>
         </div>
       </div>

    </div>
  );
}
