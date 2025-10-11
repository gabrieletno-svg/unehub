'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, LayoutDashboard, Menu, Trash2, Edit, X, Clock, User, CheckCircle, ListChecks, Loader, AlertTriangle, GripVertical, UserPlus, Calendar as CalendarIcon, Tag } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { useTaskStore } from '@/hooks/use-task-store';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Tarefa as Task, Quadro as Column } from '@/lib/types';
import { useUser } from '@/firebase';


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
                        "bg-card/80 p-3 rounded-lg border-l-4 mb-3 cursor-pointer transition-shadow shadow-sm hover:shadow-md",
                        snapshot.isDragging ? 'shadow-xl ring-2 ring-primary' : '',
                        task.status === 'done' ? 'border-green-500/50 bg-card/50' :
                        task.status === 'in-progress' ? 'border-blue-500/80' :
                        'border-border',
                    )}
                >
                    <p className={cn("text-sm font-medium text-foreground break-words", task.status === 'done' && 'line-through text-muted-foreground')}>
                        {task.title}
                    </p>
                    <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                            {task.dueDate && (
                                <span className={cn("flex items-center", new Date(task.dueDate.seconds * 1000) < new Date() && task.status !== 'done' ? "text-red-500" : "")}>
                                    <Clock className="w-3 h-3 mr-1" />
                                    {format(new Date(task.dueDate.seconds * 1000), 'dd/MM')}
                                </span>
                            )}
                            {task.checklist && task.checklist.length > 0 && (
                                <span className="flex items-center">
                                    <ListChecks className="w-3 h-3 mr-1" />
                                    {task.checklist.filter(c => c.completed).length}/{task.checklist.length}
                                </span>
                            )}
                        </div>
                        {isAssignedToMe && (
                             <Avatar className="h-5 w-5">
                                <AvatarImage src={currentUser?.photoURL || ''} alt={currentUser?.displayName || 'User'} />
                                <AvatarFallback className="text-xs">{currentUser?.displayName?.[0]}</AvatarFallback>
                            </Avatar>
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

    const handleAddCard = () => {
        if (newCardTitle.trim()) {
            onAddTask(column.id, newCardTitle);
            setNewCardTitle('');
            setIsAddingCard(false);
        }
    };

    return (
        <div className="w-[300px] flex-shrink-0 mx-2 rounded-xl h-full max-h-full flex flex-col bg-accent/40 shadow-md">
            <div className="flex justify-between items-center mb-4 p-3 cursor-grab active:cursor-grabbing">
                <h3 className="text-base font-bold text-foreground truncate">{column.name}</h3>
                <Menu className="w-4 h-4 text-muted-foreground hover:text-foreground" />
            </div>
            <Droppable droppableId={column.id} type="TASK">
                {(provided, snapshot) => (
                    <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={cn(
                            "flex-1 overflow-y-auto min-h-[100px] px-3 pt-1 pb-2 transition-colors",
                            snapshot.isDraggingOver ? 'bg-primary/10' : ''
                        )}
                    >
                        {tasks.map((task, index) => (
                            <TaskCard key={task.id} task={task} index={index} onEdit={onEditTask} />
                        ))}
                        {provided.placeholder}
                    </div>
                )}
            </Droppable>
            <div className="p-3 mt-auto flex-shrink-0">
                {isAddingCard ? (
                    <div className="space-y-2">
                        <Textarea
                            value={newCardTitle}
                            onChange={(e) => setNewCardTitle(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleAddCard())}
                            placeholder="Título da nova tarefa..."
                            className="w-full p-2 border border-input bg-background rounded-md text-sm"
                            rows={3}
                            autoFocus
                        />
                        <div className="flex gap-2">
                            <Button onClick={handleAddCard} className="flex-1" size="sm">Adicionar</Button>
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

    useEffect(() => {
        if (task) {
            setTitle(task.title);
            setDescription(task.description || '');
            setDueDate(task.dueDate ? task.dueDate.toDate() : undefined);
        }
    }, [task]);

    if (!isOpen || !task) return null;

    const handleUpdate = () => {
        onUpdate(task.id, { title, description, dueDate });
        onClose();
    };
    
    const handleDelete = () => {
        if (window.confirm('Tem a certeza que deseja excluir esta tarefa?')) {
            onDelete(task.id);
            onClose();
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <CheckCircle className="w-6 h-6 text-primary" />
                        <Input value={title} onChange={(e) => setTitle(e.target.value)} className="text-2xl font-bold border-0 shadow-none focus-visible:ring-0 p-0 h-auto" />
                    </DialogTitle>
                </DialogHeader>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 overflow-y-auto p-1">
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
                            <p className="text-sm text-muted-foreground italic">Funcionalidade de Checklist em desenvolvimento...</p>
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
                             <p className="text-sm text-muted-foreground italic">Funcionalidade de Etiquetas em desenvolvimento...</p>
                        </div>
                    </div>
                </div>

                <DialogFooter className="pt-4 border-t mt-auto">
                    <Button variant="destructive" onClick={handleDelete}><Trash2 className="w-4 h-4 mr-2"/> Excluir</Button>
                    <Button onClick={handleUpdate}>Salvar Alterações</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

// --- Componente Principal da Página ---
export default function TasksPage() {
    const { toast } = useToast();
    const [activeMuralId, setActiveMuralId] = useState<string | null>(null);
    const { murais, columns, tasks, isLoadingMurais, isLoadingMuralContent, createMural, createQuadro, addTask, updateTask, onDragEnd } = useTaskStore(activeMuralId);
    
    // Estados do Modal de Criação de Mural
    const [isMuralModalOpen, setIsMuralModalOpen] = useState(false);
    const [newMuralName, setNewMuralName] = useState('');
    const [isCreatingMural, setIsCreatingMural] = useState(false);
    
    // Estados do Modal de Detalhes da Tarefa
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    
    // Seleciona o primeiro mural por defeito
    useEffect(() => {
        if (!isLoadingMurais && !activeMuralId && murais.length > 0) {
            setActiveMuralId(murais[0].id);
        }
    }, [isLoadingMurais, activeMuralId, murais]);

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
             // Limpeza da UI após o sucesso
            setIsMuralModalOpen(false);
            setNewMuralName('');
        } catch (error: any) {
            console.error("Failed to create mural:", error);
            toast({ variant: 'destructive', title: 'Falha ao criar mural', description: error.message });
        } finally {
            // Garante que o estado de carregamento é sempre redefinido.
            setIsCreatingMural(false); 
        }
    }, [newMuralName, createMural, toast]);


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
        // Ordena as tarefas dentro de cada coluna
        for (const colId in grouped) {
            grouped[colId].sort((a, b) => a.orderIndex - b.orderIndex);
        }
        return grouped;
    }, [columns, tasks]);

    const handleAddTask = async (columnId: string, taskTitle: string) => {
        try {
            await addTask(columnId, taskTitle);
        } catch (error: any) => {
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
        // A lógica de deleção será chamada a partir do modal, mas a função está no store
        console.warn("Delete action triggered for", taskId);
    };

    const handleOpenTaskModal = (task: Task) => {
        setSelectedTask(task);
    };
    
    return (
        <div className="flex h-full font-sans bg-background text-foreground">
            {/* Modal de Criação de Mural */}
            <Dialog open={isMuralModalOpen} onOpenChange={setIsMuralModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Criar Novo Mural de Tarefas</DialogTitle>
                        <DialogDescription>Dê um nome ao seu novo mural para começar a organizar os seus projetos.</DialogDescription>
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
                        <DialogClose asChild><Button variant="ghost" disabled={isCreatingMural}>Cancelar</Button></DialogClose>
                        <Button onClick={handleCreateMural} disabled={isCreatingMural || !newMuralName.trim()}>
                            {isCreatingMural && <Loader className="w-4 h-4 mr-2 animate-spin" />}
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
              onDelete={() => { console.log('delete')}}
            />

            {/* Menu Lateral de Murais */}
            <aside className="w-64 bg-card border-r border-border flex-col p-4 shadow-xl flex-shrink-0 hidden md:flex">
                 <h1 className="text-2xl font-bold text-primary mb-6 flex items-center"><LayoutDashboard className="w-6 h-6 mr-2" /> Murais</h1>
                 <div className="flex-1 overflow-y-auto space-y-2 pr-2 -mr-2">
                    {isLoadingMurais ? (
                        <div className="space-y-2">
                            <div className="h-9 w-full bg-accent rounded-lg animate-pulse"></div>
                            <div className="h-9 w-full bg-accent rounded-lg animate-pulse"></div>
                        </div>
                    ) : murais.map(mural => (
                         <button
                            key={mural.id}
                            onClick={() => setActiveMuralId(mural.id)}
                            className={cn('w-full text-left p-3 rounded-lg transition duration-150 flex items-center truncate', 
                                activeMuralId === mural.id ? 'bg-primary/10 text-primary font-bold border-l-4 border-primary' : 'hover:bg-accent'
                            )}
                        >
                            {mural.name}
                        </button>
                    ))}
                 </div>
                 <Button onClick={() => setIsMuralModalOpen(true)} className="mt-4 w-full">
                    <Plus className="w-4 h-4 mr-2" /> Criar Mural
                 </Button>
            </aside>

            {/* Área Principal do Kanban */}
            <div className="flex-1 flex flex-col min-w-0">
                <header className="bg-card p-4 border-b border-border shadow-sm flex justify-between items-center flex-shrink-0">
                     <h2 className="text-xl font-bold text-foreground truncate">
                        {activeMuralId && murais[activeMuralId] ? murais[activeMuralId].name : 'Nenhum Mural Selecionado'}
                    </h2>
                    <Button onClick={() => createQuadro("Nova Lista")} variant="outline" disabled={!activeMuralId}>
                        <Plus className="w-4 h-4 mr-2" /> Adicionar outra lista
                    </Button>
                </header>

                <main className="flex-1 overflow-x-auto p-4 flex">
                    {isLoadingMurais || (activeMuralId && isLoadingMuralContent) ? (
                         <div className="flex flex-col items-center justify-center w-full h-full text-muted-foreground">
                             <Loader className="w-12 h-12 mb-4 animate-spin text-primary" />
                             <p className="text-lg font-semibold">A carregar o seu mural...</p>
                        </div>
                    ) : !activeMuralId && Object.keys(murais).length === 0 ? (
                         <div className="flex flex-col items-center justify-center w-full h-full text-muted-foreground">
                             <LayoutDashboard className="w-16 h-16 mb-4" />
                             <p className="text-xl font-semibold">Crie o seu primeiro mural de tarefas!</p>
                             <p className="text-sm mt-2">Clique em "Criar Mural" no menu lateral para começar.</p>
                        </div>
                    ) : (
                        <DragDropContext onDragEnd={onDragEnd}>
                            <Droppable droppableId="all-columns" direction="horizontal" type="COLUMN" isDropDisabled={!activeMuralId} isCombineEnabled={false} ignoreContainerClipping={false}>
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
                                    </div>
                                )}
                            </Droppable>
                        </DragDropContext>
                    )}
                </main>
            </div>
        </div>
    );
}
