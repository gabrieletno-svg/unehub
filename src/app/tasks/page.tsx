'use client';

import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable, type DropResult } from 'react-beautiful-dnd';
import { useTaskStore } from '@/hooks/use-task-store';
import { MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { Task, Column, ColumnId } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

// --- Sub-components ---

const TaskCard = ({ task, index, onDelete }: { task: Task; index: number; onDelete: () => void }) => {
  if (!task) return null;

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
            <h4 className="font-semibold text-sm text-foreground">{task.title}</h4>
             <Button variant="ghost" size="icon" className="h-6 w-6 flex-shrink-0" onClick={onDelete}><Trash2 className="h-4 w-4 text-muted-foreground"/></Button>
          </div>
          
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-muted-foreground">
               {/* Futuro local para data e outros ícones */}
            </div>
            {task.assignee && (
                <Avatar className="h-6 w-6">
                    {/* Idealmente, teria um mapeamento de ID para URL da foto */}
                    <AvatarFallback className="text-xs">{task.assignee.charAt(0)}</AvatarFallback>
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

const TaskColumn = ({ column, tasks, onAddTask, onDeleteTask }: { column: Column; tasks: Task[]; onAddTask: (columnId: ColumnId, title: string) => void, onDeleteTask: (taskId: string, columnId: ColumnId) => void }) => {
  const [isAdding, setIsAdding] = useState(false);
  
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
                <TaskCard key={task.id} task={task} index={index} onDelete={() => onDeleteTask(task.id, column.id)} />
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
  const { board, columns, tasks, isLoading, moveTask, addTask, deleteTask, createBoard } = useTaskStore('default');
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

    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }
    
    moveTask(draggableId, source, destination);
  };
  
  const orderedColumns = board?.columnOrder?.map(id => columns.find(c => c.id === id)).filter(Boolean) as Column[] || [];

  return (
    <div className="flex flex-col h-full overflow-hidden p-4 md:p-6 lg:p-8 bg-background">
      <header className="mb-6">
          {isLoading ? (
            <Skeleton className="h-10 w-64"/>
          ) : (
            <h1 className="text-3xl font-bold text-foreground">
                {board?.title || 'Mural de Tarefas'}
            </h1>
          )}
      </header>
      
       {isClient && (
        <DragDropContext onDragEnd={onDragEnd}>
            <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4">
                <div className="flex gap-4 items-start h-full">
                    {isLoading ? (
                        [1,2,3].map(i => (
                            <div key={i} className="w-80 flex-shrink-0">
                                <Skeleton className="h-8 w-full mb-4"/>
                                <Skeleton className="h-24 w-full mb-3"/>
                                <Skeleton className="h-24 w-full mb-3"/>
                            </div>
                        ))
                    ) : (
                        orderedColumns.map(col => {
                            const columnTasks = col.taskIds.map(taskId => tasks[taskId]).filter(Boolean);
                            return <TaskColumn key={col.id} column={col} tasks={columnTasks} onAddTask={addTask} onDeleteTask={deleteTask} />;
                        })
                    )}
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
                                    <Label htmlFor='board-title'>Título do Mural</Label>
                                    <Input 
                                        id="board-title"
                                        value={newBoardTitle}
                                        onChange={(e) => setNewBoardTitle(e.target.value)}
                                        placeholder='Ex: Marketing Q3'
                                    />
                                </div>
                                <DialogFooter>
                                    <Button variant="ghost" onClick={() => setIsBoardDialogOpen(false)}>Cancelar</Button>
                                    <Button onClick={handleCreateBoard}>Criar</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>
            </div>
        </DragDropContext>
       )}
    </div>
  );
}
