'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, LayoutDashboard, Menu, Trash2, Edit, X, Clock, User, CheckCircle, ListChecks, Loader, AlertTriangle, GripVertical, UserPlus, Calendar as CalendarIcon, Tag, ChevronDown } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { useTaskStore } from '@/hooks/use-task-store';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Tarefa as Task, Quadro as Column } from '@/lib/types';
import { useUser } from '@/firebase';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';


const getStatusColor = (status: Task['status']) => {
  switch (status) {
    case 'done':
      return 'border-green-500';
    case 'in-progress':
      return 'border-blue-500';
    case 'todo':
    default:
      return 'border-yellow-500';
  }
};

// --- Componente: Cartão de Tarefa ---
const TaskCard = ({ task, index, onEdit }: { task: Task, index: number, onEdit: (task: Task) => void }) => {
    const { user: currentUser } = useUser();
    const isAssignedToMe = task.assignedTo === currentUser?.displayName;

    return (
        <Draggable draggableId={task.id} index={index}>
            {(provided, snapshot) => (
                <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    onClick={() => onEdit(task)}
                    className={cn(
                        "bg-card p-4 rounded-lg mb-3 cursor-pointer transition-all duration-200 ease-in-out shadow-sm hover:shadow-lg hover:-translate-y-1 border-l-4",
                        snapshot.isDragging 
                            ? 'shadow-xl ring-2 ring-primary -rotate-3 border-primary' 
                            : `border-transparent hover:${getStatusColor(task.status)}`
                    )}
                >
                    <div className="flex justify-between items-start">
                        <p className={cn(
                          "text-base font-semibold text-foreground break-words pr-2",
                          task.status === 'done' && 'line-through text-muted-foreground'
                        )}>
                            {task.title}
                        </p>
                         <div className={cn('w-3 h-3 mt-1 rounded-full flex-shrink-0', getStatusColor(task.status).replace('border-', 'bg-'))}></div>
                    </div>

                    <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center space-x-3 text-xs text-muted-foreground">
                            {task.dueDate && (
                                <span className={cn("flex items-center gap-1", new Date(task.dueDate.seconds * 1000) < new Date() && task.status !== 'done' ? "text-destructive" : "")}>
                                    <Clock className="w-3 h-3" />
                                    {format(new Date(task.dueDate.seconds * 1000), 'dd/MM')}
                                </span>
                            )}
                            {task.checklist && task.checklist.length > 0 && (
                                <span className="flex items-center gap-1">
                                    <ListChecks className="w-3 h-3" />
                                    {task.checklist.filter(c => c.completed).length}/{task.checklist.length}
                                </span>
                            )}
                        </div>
                         {isAssignedToMe && currentUser && (
                             <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger>
                                        <Avatar className="h-6 w-6">
                                            <AvatarImage src={currentUser?.photoURL || ''} alt={currentUser?.displayName || 'User'} />
                                            <AvatarFallback className="text-xs">{currentUser?.displayName?.[0]}</AvatarFallback>
                                        </Avatar>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>Atribuído a si</p>
                                    </TooltipContent>
                                </Tooltip>
                             </TooltipProvider>
                        )}
                    </div>
                </div>
            )}
        </Draggable>
    );
};

// --- Componente: Coluna/Quadro ---
const TaskColumn = React.memo(({ column, tasks, onAddTask, onEditTask }: { column: Column, tasks: Task[], onAddTask: (columnId: string, title: string) => void, onEditTask: (task: Task) => void }) => {
    const [newCardTitle, setNewCardTitle] = useState('');
    const [isAddingCard, setIsAddingCard] = useState(false);
    
    const getColumnIndicatorColor = (columnName: string) => {
        const name = columnName.toLowerCase();
        if (name.includes('fazer')) return 'bg-yellow-500';
        if (name.includes('andamento')) return 'bg-blue-500';
        if (name.includes('concluído')) return 'bg-green-500';
        return 'bg-border';
    };
    
    const handleAdd = () => {
        if (newCardTitle.trim()) {
            onAddTask(column.id, newCardTitle.trim());
            setNewCardTitle('');
            setIsAddingCard(false);
        }
    };


    return (
        <div className="w-[320px] flex-shrink-0 mx-2.5 rounded-xl h-full max-h-full flex flex-col bg-card/60 shadow-sm">
            <div className="flex justify-between items-center p-4 border-b border-border/80">
                <div className="flex items-center gap-3">
                  <div className={cn("w-2.5 h-2.5 rounded-full", getColumnIndicatorColor(column.name))}></div>
                  <h3 className="text-lg font-bold text-foreground truncate">{column.name}</h3>
                </div>
                <span className="text-sm font-bold text-muted-foreground">{tasks.length}</span>
            </div>
            <Droppable droppableId={column.id} type="TASK">
                {(provided, snapshot) => (
                    <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={cn(
                            "flex-1 overflow-y-auto min-h-[100px] p-4 transition-colors",
                            snapshot.isDraggingOver ? 'bg-primary/5' : ''
                        )}
                    >
                        {tasks.map((task, index) => (
                            <TaskCard key={task.id} task={task} index={index} onEdit={onEditTask} />
                        ))}
                        {provided.placeholder}
                         {tasks.length === 0 && !isAddingCard && (
                            <div className="text-center text-sm text-muted-foreground py-10 px-4 border-2 border-dashed rounded-lg">
                                Nenhuma tarefa aqui.
                            </div>
                        )}
                    </div>
                )}
            </Droppable>
            <div className="p-3 mt-auto flex-shrink-0 border-t border-border/80">
                {isAddingCard ? (
                    <div className="space-y-2">
                        <Textarea
                            value={newCardTitle}
                            onChange={(e) => setNewCardTitle(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleAdd();
                                }
                            }}
                            placeholder="O que precisa ser feito?"
                            className="w-full p-2 border-input bg-background rounded-md text-sm"
                            rows={3}
                            autoFocus
                        />
                        <div className="flex gap-2">
                            <Button onClick={handleAdd} className="flex-1" size="sm">Adicionar Tarefa</Button>
                            <Button onClick={() => setIsAddingCard(false)} variant="ghost" size="icon"><X className="w-4 h-4" /></Button>
                        </div>
                    </div>
                ) : (
                    <Button
                        onClick={() => setIsAddingCard(true)}
                        variant="ghost"
                        className="w-full p-2 text-sm text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-md flex items-center justify-center font-medium"
                    >
                        <Plus className="w-4 h-4 mr-2" /> Adicionar tarefa
                    </Button>
                )}
            </div>
        </div>
    );
});
TaskColumn.displayName = 'TaskColumn';


// --- Modal: Detalhes da Tarefa ---
const TaskDetailModal = ({ task, isOpen, onClose, onUpdate, onDelete }: { task: Task | null, isOpen: boolean, onClose: () => void, onUpdate: (taskId: string, updates: Partial<Task>) => void, onDelete: (taskId: string) => void }) => {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
    const [isSaving, setIsSaving] = useState(false);
    const { toast } = useToast();

    useEffect(() => {
        if (task) {
            setTitle(task.title);
            setDescription(task.description || '');
            setDueDate(task.dueDate ? task.dueDate.toDate() : undefined);
        }
    }, [task]);

    if (!isOpen || !task) return null;

    const handleUpdate = async () => {
        if (!title.trim()) {
            toast({ variant: 'destructive', title: 'O título não pode estar vazio.' });
            return;
        }
        setIsSaving(true);
        try {
            await onUpdate(task.id, { title, description, dueDate });
            toast({ title: "Tarefa atualizada com sucesso." });
            onClose();
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Erro ao salvar', description: error.message });
        } finally {
            setIsSaving(false);
        }
    };
    
    const handleDelete = async () => {
        if (window.confirm('Tem a certeza que deseja excluir esta tarefa? Esta ação não pode ser desfeita.')) {
            try {
                await onDelete(task.id);
                toast({ title: "Tarefa excluída." });
                onClose();
            } catch (error: any) {
                toast({ variant: 'destructive', title: 'Erro ao excluir', description: error.message });
            }
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <CheckCircle className="w-6 h-6 text-primary" />
                        <Input value={title} onChange={(e) => setTitle(e.target.value)} className="text-2xl font-bold border-0 shadow-none focus-visible:ring-0 p-0 h-auto bg-transparent" />
                    </DialogTitle>
                </DialogHeader>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 overflow-y-auto p-1 pr-4 -mr-4">
                    {/* Coluna Esquerda: Descrição, Checklist, etc. */}
                    <div className="md:col-span-2 space-y-6">
                        <div>
                           <h4 className="text-lg font-semibold text-foreground mb-2 flex items-center"><Menu className="w-5 h-5 mr-2" /> Descrição</h4>
                           <Textarea 
                             value={description}
                             onChange={e => setDescription(e.target.value)}
                             placeholder="Adicione uma descrição detalhada da tarefa..."
                             rows={6}
                             className="bg-input"
                           />
                        </div>
                        <div>
                            <h4 className="text-lg font-semibold text-foreground mb-2 flex items-center"><ListChecks className="w-5 h-5 mr-2" /> Checklist</h4>
                            <div className="p-4 rounded-lg bg-accent/50 text-center text-sm text-muted-foreground border-2 border-dashed">
                              Funcionalidade de Checklist em desenvolvimento...
                            </div>
                        </div>
                    </div>

                    {/* Coluna Direita: Metadados */}
                    <div className="md:col-span-1 space-y-4">
                        <div className="p-3 bg-accent/50 rounded-lg">
                           <h4 className="text-sm font-medium text-foreground mb-2">Responsável</h4>
                           <Button variant="ghost" className="w-full justify-start p-2 h-auto space-x-2">
                               <Avatar className="h-6 w-6">
                                  <AvatarImage src="" />
                                  <AvatarFallback className="text-xs">{task.assignedTo?.[0]}</AvatarFallback>
                               </Avatar>
                               <span>{task.assignedTo || 'Ninguém atribuído'}</span>
                           </Button>
                        </div>
                        <div className="p-3 bg-accent/50 rounded-lg">
                            <h4 className="text-sm font-medium text-foreground mb-2">Data de Entrega</h4>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !dueDate && "text-muted-foreground")}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {dueDate ? format(dueDate, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <Calendar mode="single" selected={dueDate} onSelect={setDueDate} initialFocus />
                                </PopoverContent>
                            </Popover>
                        </div>
                         <div className="p-3 bg-accent/50 rounded-lg">
                            <h4 className="text-sm font-medium text-foreground mb-2">Etiquetas</h4>
                            <div className="text-center text-xs text-muted-foreground p-2 border border-dashed rounded-md">
                               Em desenvolvimento...
                            </div>
                        </div>
                    </div>
                </div>

                <DialogFooter className="pt-4 border-t mt-auto">
                    <Button variant="destructive" onClick={handleDelete}><Trash2 className="w-4 h-4 mr-2"/> Excluir Tarefa</Button>
                    <div className="flex-grow"></div>
                    <Button variant="ghost" onClick={onClose} disabled={isSaving}>Cancelar</Button>
                    <Button onClick={handleUpdate} disabled={isSaving}>
                        {isSaving && <Loader className="w-4 h-4 mr-2 animate-spin"/>}
                        {isSaving ? 'A Salvar...' : 'Salvar Alterações'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

const AddColumn = ({ onAddColumn }: { onAddColumn: (name: string) => void }) => {
    const [isAdding, setIsAdding] = useState(false);
    const [name, setName] = useState('');

    const handleAdd = () => {
        if (name.trim()) {
            onAddColumn(name.trim());
            setName('');
            setIsAdding(false);
        }
    };

    if (isAdding) {
        return (
            <div className="w-[320px] flex-shrink-0 mx-2.5 p-3 rounded-xl bg-card/60 shadow-sm space-y-2">
                <Input
                    placeholder="Inserir o nome da lista..."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                    autoFocus
                    className="bg-background"
                />
                <div className="flex items-center gap-2">
                    <Button onClick={handleAdd} className="flex-1">Criar Lista</Button>
                    <Button variant="ghost" size="icon" onClick={() => setIsAdding(false)}>
                        <X className="w-5 h-5" />
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-[320px] flex-shrink-0 mx-2.5">
            <Button
                variant="outline"
                className="w-full justify-start p-3 h-auto bg-primary/5 hover:bg-primary/10 border-dashed"
                onClick={() => setIsAdding(true)}
            >
                <Plus className="w-4 h-4 mr-2" /> Adicionar outra lista
            </Button>
        </div>
    );
};


// --- Componente Principal da Página ---
export default function TasksPage() {
    const { toast } = useToast();
    const [activeMuralId, setActiveMuralId] = useState<string | null>(null);
    const { murais, columns, tasks, isLoadingMurais, isLoadingMuralContent, createMural, createQuadro, addTask, updateTask, onDragEnd, deleteTask } = useTaskStore(activeMuralId);
    
    // Estados do Modal de Criação de Mural
    const [isMuralModalOpen, setIsMuralModalOpen] = useState(false);
    const [newMuralName, setNewMuralName] = useState('');
    const [isCreatingMural, setIsCreatingMural] = useState(false);
    
    // Estados do Modal de Detalhes da Tarefa
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    
    useEffect(() => {
        if (!isLoadingMurais && murais.length > 0 && !activeMuralId) {
            setActiveMuralId(murais[0].id);
        }
    }, [isLoadingMurais, murais, activeMuralId]);

    const handleCreateMural = useCallback(async () => {
        if (!newMuralName.trim()) {
            toast({ variant: 'destructive', title: 'O nome do mural não pode estar vazio.' });
            return;
        }

        setIsCreatingMural(true);
        try {
            const newId = await createMural(newMuralName);
            if (newId) {
                setActiveMuralId(newId);
                toast({ title: "Mural criado com sucesso!" });
            }
            setIsMuralModalOpen(false);
            setNewMuralName('');
        } catch (error: any) {
            console.error("Failed to create mural:", error);
            toast({ variant: 'destructive', title: 'Falha ao criar mural', description: error.message });
        } finally {
            setIsCreatingMural(false);
        }
    }, [newMuralName, createMural, toast]);

    const handleCreateQuadro = useCallback(async (name: string) => {
        if (!name.trim()) return;
        try {
            await createQuadro(name);
            toast({ title: `Lista "${name}" criada.`});
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Erro ao criar lista', description: error.message });
        }
    }, [createQuadro, toast]);


    const orderedColumns = useMemo(() => {
        return Object.values(columns).sort((a, b) => a.orderIndex - b.orderIndex);
    }, [columns]);

    const tasksByColumn = useMemo(() => {
        const grouped: { [key: string]: Task[] } = {};
        Object.values(columns).forEach(col => {
            grouped[col.id] = [];
        });
        Object.values(tasks).forEach(task => {
            if (grouped[task.boardId]) {
                grouped[task.boardId].push(task);
            }
        });
        for (const colId in grouped) {
            grouped[colId].sort((a, b) => a.orderIndex - b.orderIndex);
        }
        return grouped;
    }, [columns, tasks]);

    const handleAddTask = async (columnId: string, taskTitle: string) => {
        try {
            await addTask(columnId, taskTitle);
            toast({ title: 'Tarefa adicionada!' });
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Erro ao adicionar tarefa', description: error.message });
        }
    };
    

    const handleUpdateTask = async (taskId: string, updates: Partial<Task>) => {
        try {
            await updateTask(taskId, updates);
            toast({ title: 'Tarefa atualizada.'});
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Erro ao atualizar tarefa', description: error.message });
        }
    };

    const handleDeleteTask = async (taskId: string) => {
       try {
            await deleteTask(taskId);
            toast({ title: 'Tarefa excluída.'});
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Erro ao excluir tarefa', description: error.message });
        }
    };

    const handleOpenTaskModal = (task: Task) => {
        setSelectedTask(task);
    };
    
    return (
        <div className="flex h-full flex-col font-sans bg-background text-foreground">
            {/* Modal de Criação de Mural */}
            <Dialog open={isMuralModalOpen} onOpenChange={setIsMuralModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Criar Novo Mural</DialogTitle>
                        <DialogDescription>Dê um nome ao seu novo mural de tarefas para começar a organizar o seu trabalho.</DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <Input
                            placeholder="Ex: Lançamento do Produto X"
                            value={newMuralName}
                            onChange={(e) => setNewMuralName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleCreateMural()}
                            disabled={isCreatingMural}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsMuralModalOpen(false)} disabled={isCreatingMural}>Cancelar</Button>
                        <Button onClick={handleCreateMural} disabled={isCreatingMural || !newMuralName.trim()}>
                            {isCreatingMural ? <Loader className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                            {isCreatingMural ? 'A Criar...' : 'Criar Mural'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal de Detalhes da Tarefa */}
            <TaskDetailModal 
              isOpen={!!selectedTask}
              onClose={() => setSelectedTask(null)}
              task={selectedTask}
              onUpdate={handleUpdateTask}
              onDelete={handleDeleteTask}
            />

            {isLoadingMurais ? (
                <div className="flex flex-col items-center justify-center w-full h-full text-muted-foreground">
                    <Loader className="w-12 h-12 mb-4 animate-spin text-primary" />
                    <p className="text-lg font-semibold">A carregar os seus murais...</p>
               </div>
            ) : murais.length === 0 ? (
                <div className="flex flex-col flex-1">
                    <header className="flex-shrink-0 bg-background p-4 flex justify-between items-center border-b border-border">
                        <h1 className="text-xl font-bold">Mural de Tarefas</h1>
                        <Button onClick={() => setIsMuralModalOpen(true)}>
                            <Plus className="w-4 h-4 mr-2"/>
                            Criar Mural
                        </Button>
                    </header>
                    <main className="flex flex-1 items-center justify-center text-center">
                        <div className="flex flex-col items-center gap-4">
                             <LayoutDashboard className="w-16 h-16 text-muted-foreground" />
                             <h2 className="text-2xl font-bold">Crie o seu primeiro mural de tarefas!</h2>
                             <p className="max-w-sm text-muted-foreground">Os murais ajudam a organizar os seus projetos. Comece por criar um para agrupar as suas listas e tarefas.</p>
                             <Button size="lg" onClick={() => setIsMuralModalOpen(true)}>
                                <Plus className="w-4 h-4 mr-2"/>
                                Criar Primeiro Mural
                             </Button>
                        </div>
                    </main>
                </div>
            ) : (
                <div className="flex flex-col h-full w-full">
                    <header className="bg-background p-3 border-b border-border flex justify-between items-center flex-shrink-0">
                         <div className="flex items-center gap-2">
                            <LayoutDashboard className="w-6 h-6 text-primary" />
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" className="text-2xl font-bold text-foreground p-1 h-auto">
                                         {activeMuralId && murais.find(m => m.id === activeMuralId) ? murais.find(m => m.id === activeMuralId)!.name : 'Selecione um Mural'}
                                         <ChevronDown className="w-5 h-5 ml-2" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start">
                                    {murais.map(mural => (
                                        <DropdownMenuItem key={mural.id} onClick={() => setActiveMuralId(mural.id)} disabled={activeMuralId === mural.id}>
                                            {mural.name}
                                        </DropdownMenuItem>
                                    ))}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={() => setIsMuralModalOpen(true)}>
                                        <Plus className="w-4 h-4 mr-2"/>
                                        Criar Novo Mural
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                         </div>
                    </header>
                    <main className="flex-1 overflow-x-auto p-6 flex bg-background">
                        {isLoadingMuralContent ? (
                            <div className="flex flex-col items-center justify-center w-full h-full text-muted-foreground">
                                 <Loader className="w-12 h-12 mb-4 animate-spin text-primary" />
                                 <p className="text-lg font-semibold">A carregar as tarefas...</p>
                            </div>
                        ) : (
                            <DragDropContext onDragEnd={onDragEnd}>
                                <Droppable droppableId="all-columns" direction="horizontal" type="COLUMN">
                                    {(provided) => (
                                        <div
                                            {...provided.droppableProps}
                                            ref={provided.innerRef}
                                            className="flex flex-row items-start h-full min-h-full"
                                        >
                                            {orderedColumns.map((col, index) => (
                                                <Draggable key={col.id} draggableId={col.id} index={index}>
                                                    {(provided) => (
                                                        <div
                                                            ref={provided.innerRef}
                                                            {...provided.draggableProps}
                                                            {...provided.dragHandleProps}
                                                        >
                                                            <TaskColumn
                                                                column={col}
                                                                tasks={tasksByColumn[col.id] || []}
                                                                onAddTask={handleAddTask}
                                                                onEditTask={handleOpenTaskModal}
                                                            />
                                                        </div>
                                                    )}
                                                </Draggable>
                                            ))}
                                            {provided.placeholder}
                                            <AddColumn onAddColumn={handleCreateQuadro} />
                                        </div>
                                    )}
                                </Droppable>
                            </DragDropContext>
                        )}
                    </main>
                </div>
            )}
        </div>
    );
}
