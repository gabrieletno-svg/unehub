
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, LayoutDashboard, Trash2, Edit, X, Loader2 } from 'lucide-react';
import { useTaskStore } from '@/hooks/use-task-store';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { DragDropContext, Droppable, Draggable, type OnDragEndResponder } from 'react-beautiful-dnd';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Calendar as CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { type Tarefa } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

// --- TaskCard Component ---
const TaskCard = ({ task, index, onEdit }: { task: Tarefa, index: number, onEdit: (task: Tarefa) => void }) => {
    const { updateTask } = useTaskStore(task.muralId);

    const handleStatusToggle = useCallback(async () => {
        try {
            const newStatus = task.status === 'done' ? 'todo' : 'done';
            await updateTask(task.id, { status: newStatus });
        } catch (error) {
            console.error("Failed to toggle task status", error);
        }
    }, [task, updateTask]);

    const statusIndicatorColor = useMemo(() => {
        switch (task.status) {
            case 'todo': return 'bg-yellow-500';
            case 'in-progress': return 'bg-blue-500';
            case 'done': return 'bg-green-500';
            default: return 'bg-gray-400';
        }
    }, [task.status]);

    return (
        <Draggable draggableId={task.id} index={index}>
            {(provided, snapshot) => (
                <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    className={`bg-card p-3 rounded-lg border border-border/50 shadow-sm mb-3 transition-shadow ${snapshot.isDragging ? 'shadow-lg ring-2 ring-primary' : ''}`}
                    style={{ ...provided.draggableProps.style }}
                    onClick={() => onEdit(task)}
                >
                    <div className="flex justify-between items-start">
                        <p className="text-sm font-medium text-foreground break-words flex-1 pr-2">{task.title}</p>
                        <Button variant="ghost" size="icon" className="w-6 h-6 flex-shrink-0">
                            <Edit className="w-3.5 h-3.5 text-muted-foreground" />
                        </Button>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center gap-2">
                             <div className={`w-2.5 h-2.5 rounded-full ${statusIndicatorColor}`} title={`Status: ${task.status}`}></div>
                            {task.dueDate && (
                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                    <CalendarIcon className="w-3 h-3" />
                                    {format(task.dueDate.toDate(), 'dd/MM')}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </Draggable>
    );
};


// --- TaskColumn Component ---
const TaskColumn = React.memo(({ column, tasks, index, onAddTask, onEditTask, isSubmitting }: { column: any, tasks: Tarefa[], index: number, onAddTask: (columnId: string, title: string) => void, onEditTask: (task: Tarefa) => void, isSubmitting: boolean }) => {
    const [isAdding, setIsAdding] = useState(false);
    const [newCardTitle, setNewCardTitle] = useState('');
    
    const handleAddCard = async () => {
        if (!newCardTitle.trim()) return;
        try {
            await onAddTask(column.id, newCardTitle);
            setNewCardTitle('');
            setIsAdding(false);
        } catch (error) {
            console.error("Error adding card:", error);
        }
    };
    
    return (
        <Draggable draggableId={column.id} index={index} isDragDisabled={isAdding}>
            {(provided, snapshot) => (
                <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    className={`w-[320px] flex-shrink-0 `}
                >
                    <div className={`bg-accent/40 rounded-xl shadow-md h-full flex flex-col max-h-full ${snapshot.isDragging ? 'ring-2 ring-primary' : ''}`}>
                        <div {...provided.dragHandleProps} className="p-3 flex justify-between items-center cursor-grab active:cursor-grabbing">
                            <h3 className="font-semibold text-foreground text-base">{column.name}</h3>
                            <span className="text-sm text-muted-foreground">{tasks.length}</span>
                        </div>
                        <Droppable droppableId={column.id} type="TASK">
                            {(provided, snapshot) => (
                                <div
                                    ref={provided.innerRef}
                                    {...provided.droppableProps}
                                    className={`px-3 pt-2 pb-1 flex-1 overflow-y-auto transition-colors ${snapshot.isDraggingOver ? 'bg-primary/10' : ''}`}
                                >
                                    {tasks.map((task, idx) => (
                                        <TaskCard key={task.id} task={task} index={idx} onEdit={onEditTask} />
                                    ))}
                                    {provided.placeholder}
                                </div>
                            )}
                        </Droppable>
                        <div className="p-3 mt-auto">
                            {isAdding ? (
                                <div className="space-y-2">
                                    <Textarea
                                        placeholder="Introduza um título para esta tarefa..."
                                        value={newCardTitle}
                                        onChange={(e) => setNewCardTitle(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleAddCard()}
                                        autoFocus
                                        disabled={isSubmitting}
                                    />
                                    <div className="flex items-center gap-2">
                                        <Button onClick={handleAddCard} disabled={!newCardTitle.trim() || isSubmitting}>
                                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                            Adicionar Tarefa
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => setIsAdding(false)} disabled={isSubmitting}>
                                            <X className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <Button variant="ghost" className="w-full justify-start" onClick={() => setIsAdding(true)}>
                                    <Plus className="mr-2 h-4 w-4" /> Adicionar tarefa
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </Draggable>
    );
});
TaskColumn.displayName = 'TaskColumn';


// --- Main Tasks Page Component ---
export default function TasksPage() {
    const [isClient, setIsClient] = useState(false);
    const [activeMuralId, setActiveMuralId] = useState<string | null>(null);
    
    // O hook agora só precisa do ID do mural ativo
    const { 
        murais, 
        columns, 
        tasks, 
        isLoadingMurais,
        isLoadingMuralContent,
        createMural, 
        createQuadro, 
        addTask, 
        updateTask, 
        onDragEnd 
    } = useTaskStore(activeMuralId);

    // Estados locais para controlar a UI (modais, formulários)
    const [isMuralModalOpen, setIsMuralModalOpen] = useState(false);
    const [newMuralName, setNewMuralName] = useState('');
    const [isCreatingMural, setIsCreatingMural] = useState(false);
    const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
    const [editingTask, setEditingTask] = useState<Tarefa | null>(null);
    const [isSubmittingTask, setIsSubmittingTask] = useState(false);
    const [isAddingList, setIsAddingList] = useState(false);
    const [newListTitle, setNewListTitle] = useState('');
    const [isSubmittingList, setIsSubmittingList] = useState(false);
    
    const { toast } = useToast();

    useEffect(() => {
        setIsClient(true);
    }, []);

    // Efeito para selecionar o primeiro mural assim que eles forem carregados
    useEffect(() => {
        if (!isLoadingMurais && !activeMuralId && murais && Object.keys(murais).length > 0) {
            const sortedMurais = Object.values(murais).sort((a,b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0));
            setActiveMuralId(sortedMurais[0].id);
        }
    }, [murais, isLoadingMurais, activeMuralId]);

    const handleCreateMural = async () => {
        if (!newMuralName.trim()) {
            toast({ variant: 'destructive', title: 'O nome do mural não pode estar vazio.' });
            return;
        }
        
        setIsCreatingMural(true); // Controla o estado de loading localmente
        try {
            const newMuralId = await createMural(newMuralName);
            if (newMuralId) {
                setActiveMuralId(newMuralId); // Ativa o novo mural
                toast({ title: 'Mural criado com sucesso!' });
                setNewMuralName('');
                setIsMuralModalOpen(false);
            }
        } catch (error) {
            toast({ variant: 'destructive', title: 'Erro ao criar mural.', description: (error as Error).message });
        } finally {
            setIsCreatingMural(false); // Garante que o estado de loading é sempre resetado
        }
    };
    
    const handleAddColumn = async () => {
        if (!activeMuralId || !newListTitle.trim()) return;
        setIsSubmittingList(true);
        try {
            await createQuadro(newListTitle);
            setNewListTitle('');
            setIsAddingList(false);
            toast({ title: 'Lista adicionada!' });
        } catch (error) {
            toast({ variant: 'destructive', title: 'Erro ao adicionar lista.' });
        } finally {
            setIsSubmittingList(false);
        }
    };

    const handleAddTask = async (columnId: string, title: string) => {
        if (!activeMuralId) return;
        setIsSubmittingTask(true);
        try {
            await addTask(columnId, title);
            toast({ title: 'Tarefa adicionada!' });
        } catch (error) {
            console.error("Error in handleAddTask:", error);
            toast({ variant: "destructive", title: "Erro ao adicionar tarefa" });
        }
        finally {
            setIsSubmittingTask(false);
        }
    };

    const handleEditTask = useCallback((task: Tarefa) => {
        setEditingTask(task);
        setIsTaskModalOpen(true);
    }, []);

    const handleSaveTask = async (updates: Partial<Tarefa>) => {
        if (!editingTask || !activeMuralId) return;
        setIsSubmittingTask(true);
        try {
            await updateTask(editingTask.id, updates);
            toast({ title: "Tarefa atualizada!" });
            setIsTaskModalOpen(false);
            setEditingTask(null);
        } catch (error) {
            toast({ variant: 'destructive', title: "Erro ao atualizar tarefa." });
        } finally {
            setIsSubmittingTask(false);
        }
    };
    
    const orderedColumns = useMemo(() => {
        if (!columns) return [];
        return Object.values(columns).sort((a, b) => a.orderIndex - b.orderIndex);
    }, [columns]);

    const tasksByColumn = useMemo(() => {
        const acc: Record<string, Tarefa[]> = {};
        if (!tasks || !columns) return acc;
        
        orderedColumns.forEach(col => {
            acc[col.id] = [];
        });

        Object.values(tasks).forEach(task => {
            if (acc[task.boardId]) {
                acc[task.boardId].push(task);
            }
        });
        
        for (const boardId in acc) {
            acc[boardId].sort((a, b) => a.orderIndex - b.orderIndex);
        }

        return acc;
    }, [tasks, columns, orderedColumns]);

    if (!isClient) {
        return (
            <div className="flex-1 p-6 space-y-4 h-full flex flex-col">
                <header className="p-4 flex justify-between items-center border-b border-border flex-shrink-0 -mx-6 px-6">
                    <Skeleton className="h-8 w-1/4" />
                    <Skeleton className="h-9 w-32" />
                </header>
                <div className="flex-1 overflow-x-auto overflow-y-hidden flex items-start gap-4 p-4">
                    <Skeleton className="w-[320px] h-full rounded-xl" />
                    <Skeleton className="w-[320px] h-full rounded-xl" />
                    <Skeleton className="w-[320px] h-full rounded-xl" />
                </div>
            </div>
        );
    }
    
    const muralName = murais && activeMuralId && murais[activeMuralId] ? murais[activeMuralId]?.name : 'Carregando...';

    return (
        <div className="h-full flex flex-col">
            <header className="p-4 flex justify-between items-center border-b border-border flex-shrink-0">
                <div className="flex items-center gap-4">
                     {isLoadingMurais ? <Skeleton className="h-8 w-48" /> : Object.keys(murais).length > 0 ? (
                        <>
                           <h1 className="text-xl font-bold">{activeMuralId ? muralName : "Selecione um Mural"}</h1>
                           <select
                                value={activeMuralId || ''}
                                onChange={(e) => setActiveMuralId(e.target.value)}
                                className="bg-card border border-input rounded-md px-3 py-1.5 text-sm focus:ring-primary focus:border-primary"
                           >
                            {Object.values(murais).sort((a,b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0)).map(m => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                            </select>
                        </>
                    ) : (
                         <h1 className="text-xl font-bold">Mural de Tarefas</h1>
                    )}
                </div>
                <Button onClick={() => setIsMuralModalOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" /> Criar Mural
                </Button>
            </header>

             <main className="flex-1 overflow-x-auto overflow-y-hidden p-4">
                {isLoadingMurais || (isLoadingMuralContent && activeMuralId) ? (
                    <div className="flex h-full w-full items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                ) : !activeMuralId ? (
                    <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
                        <LayoutDashboard className="w-16 h-16 mb-4" />
                        <h3 className="text-xl font-semibold">Crie o seu primeiro mural de tarefas!</h3>
                        <p className="max-w-md mt-2">Os murais ajudam a organizar os seus projetos. Comece por criar um para agrupar as suas listas e tarefas.</p>
                        <Button className="mt-6" onClick={() => setIsMuralModalOpen(true)}>
                            <Plus className="mr-2 h-4 w-4"/>
                            Criar Primeiro Mural
                        </Button>
                    </div>
               ) : (
                    <DragDropContext onDragEnd={onDragEnd}>
                        <Droppable droppableId="all-columns" direction="horizontal" type="COLUMN" isDropDisabled={!activeMuralId} isCombineEnabled={false} ignoreContainerClipping={false}>
                            {(provided) => (
                                <div
                                    {...provided.droppableProps}
                                    ref={provided.innerRef}
                                    className="flex items-start gap-4 h-full"
                                >
                                    {orderedColumns.map((col, index) => {
                                        const colTasks = tasksByColumn[col.id] || [];
                                        return <TaskColumn key={col.id} column={col} tasks={colTasks} index={index} onAddTask={handleAddTask} onEditTask={handleEditTask} isSubmitting={isSubmittingTask} />;
                                    })}
                                    {provided.placeholder}
                                    
                                    <div className="w-[300px] flex-shrink-0">
                                        {isAddingList ? (
                                            <div className="bg-accent/40 p-3 rounded-xl space-y-2">
                                                <Input 
                                                    placeholder="Introduza o título da lista..."
                                                    value={newListTitle}
                                                    onChange={(e) => setNewListTitle(e.target.value)}
                                                    onKeyDown={(e) => e.key === 'Enter' && handleAddColumn()}
                                                    autoFocus
                                                    disabled={isSubmittingList}
                                                />
                                                <div className="flex items-center gap-2">
                                                    <Button onClick={handleAddColumn} disabled={!newListTitle.trim() || isSubmittingList}>
                                                        {isSubmittingList && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                                        Adicionar Lista
                                                    </Button>
                                                     <Button variant="ghost" size="icon" onClick={() => setIsAddingList(false)} disabled={isSubmittingList}>
                                                        <X className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <Button variant="outline" className="w-full bg-primary/5 hover:bg-primary/10 border-dashed" onClick={() => setIsAddingList(true)}>
                                                <Plus className="mr-2 h-4 w-4" /> Adicionar outra lista
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </Droppable>
                    </DragDropContext>
               )}
            </main>


             {/* Create Mural Modal */}
            <Dialog open={isMuralModalOpen} onOpenChange={setIsMuralModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Criar Novo Mural</DialogTitle>
                        <DialogDescription>Dê um nome ao seu novo mural de tarefas.</DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <Input
                            placeholder="Ex: Lançamento do Produto Q3"
                            value={newMuralName}
                            onChange={e => setNewMuralName(e.target.value)}
                            disabled={isCreatingMural}
                        />
                    </div>
                    <DialogFooter>
                        <DialogClose asChild><Button variant="ghost" disabled={isCreatingMural}>Cancelar</Button></DialogClose>
                        <Button onClick={handleCreateMural} disabled={!newMuralName.trim() || isCreatingMural}>
                             {isCreatingMural && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                             {isCreatingMural ? 'A Criar...' : 'Criar Mural'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            
            <TaskModal
                isOpen={isTaskModalOpen}
                onClose={() => { setIsTaskModalOpen(false); setEditingTask(null); }}
                task={editingTask}
                onSave={handleSaveTask}
            />
        </div>
    );
}

const TaskModal = ({ isOpen, onClose, task, onSave }: { isOpen: boolean, onClose: () => void, task: Tarefa | null, onSave: (updates: Partial<Tarefa>) => Promise<void> }) => {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [dueDate, setDueDate] = useState<Date | undefined>();
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (task) {
            setTitle(task.title);
            setDescription(task.description || '');
            setDueDate(task.dueDate ? task.dueDate.toDate() : undefined);
        }
    }, [task]);

    if (!isOpen || !task) return null;

    const handleSaveChanges = async () => {
        setIsSaving(true);
        try {
            const updates: Partial<Tarefa> = {};
            if (title !== task.title) updates.title = title;
            if (description !== (task.description || '')) updates.description = description;
            
            const originalTime = task.dueDate ? task.dueDate.toDate().getTime() : undefined;
            const newTime = dueDate ? dueDate.getTime() : undefined;
            
            if (originalTime !== newTime) {
                updates.dueDate = dueDate as any;
            }
            
            await onSave(updates);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                     <DialogTitle>
                        <Input 
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="text-lg font-bold border-none focus-visible:ring-0 shadow-none p-0"
                            disabled={isSaving}
                        />
                    </DialogTitle>
                </DialogHeader>
                <div className="py-4 space-y-6">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Descrição</label>
                        <Textarea
                            placeholder="Adicione uma descrição mais detalhada..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={5}
                            disabled={isSaving}
                        />
                    </div>
                     <div className="space-y-2">
                        <label className="text-sm font-medium">Data de Entrega</label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={`w-full justify-start text-left font-normal ${!dueDate && "text-muted-foreground"}`}
                                    disabled={isSaving}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {dueDate ? format(dueDate, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar mode="single" selected={dueDate} onSelect={setDueDate} initialFocus />
                            </PopoverContent>
                        </Popover>
                    </div>
                </div>
                <DialogFooter>
                    <Button onClick={handleSaveChanges} disabled={isSaving}>
                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                        Salvar Alterações
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
