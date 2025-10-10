'use client';

import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable, type DropResult } from 'react-beautiful-dnd';
import { useTaskStore } from '@/hooks/use-task-store';
import { MoreHorizontal, Plus, Trash2, Calendar, User, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { Task, Column, ColumnId } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/auth-context';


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
             <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onDelete}><Trash2 className="h-4 w-4 text-muted-foreground"/></Button>
          </div>
          
          {task.tags && task.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {task.tags.map(tag => (
                  <span key={tag} className="px-2 py-0.5 text-xs rounded-md bg-yellow-500/20 text-yellow-500">{tag}</span>
              ))}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-muted-foreground">
                {task.dueDate && <>
                    <Calendar className="h-4 w-4"/>
                    <span className="text-xs">{new Date(task.dueDate.seconds * 1000).toLocaleDateString('pt-BR', {month: 'short', day: 'numeric'})}</span>
                </>}
            </div>
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-xs">{task.assignee ? task.assignee.charAt(0) : '?'}</AvatarFallback>
            </Avatar>
          </div>
        </div>
      )}
    </Draggable>
  );
};


const AddTaskForm = ({ columnId, onAdd, onCancel }: { columnId: ColumnId, onAdd: (title: string) => void, onCancel: () => void }) => {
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
                <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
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
    <div className="w-80 flex-shrink-0 bg-background/50 rounded-xl p-2">
      <div className="flex items-center justify-between p-2 mb-2">
        <h3 className="font-semibold text-foreground">{column.title}</h3>
        <Button variant="ghost" size="icon" className="h-7 w-7">
            <MoreHorizontal className="w-5 h-5 text-muted-foreground" />
        </Button>
      </div>

      <Droppable droppableId={column.id} type="TASK">
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={cn(
              'min-h-[100px] rounded-lg transition-colors',
              snapshot.isDraggingOver && 'bg-accent'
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
          <AddTaskForm columnId={column.id} onAdd={handleAdd} onCancel={() => setIsAdding(false)}/>
      ) : (
        <Button variant="ghost" className="w-full justify-start mt-2" onClick={() => setIsAdding(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Adicionar um cartão
        </Button>
      )}
    </div>
  );
};


// --- Main Page Component ---

export default function TasksPage() {
  const { board, columns, tasks, isLoading, moveTask, addTask, deleteTask } = useTaskStore('default');
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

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
    <div className="flex flex-col h-full overflow-hidden p-4 md:p-6 lg:p-8">
      <header className="mb-6">
          {isLoading ? (
            <Skeleton className="h-8 w-64"/>
          ) : (
            <h1 className="text-3xl font-bold text-foreground">
                {board?.title || 'Mural de Tarefas'}
            </h1>
          )}
      </header>
      
       {isClient && (
        <DragDropContext onDragEnd={onDragEnd}>
            <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4">
                <div className="flex gap-4 items-start">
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
                     <div>
                        <Button variant="outline" className="w-80 bg-accent/50 hover:bg-accent">
                            <Plus className="h-4 w-4 mr-2"/>
                            Adicionar outra lista
                        </Button>
                    </div>
                </div>
            </div>
        </DragDropContext>
       )}
    </div>
  );
}
