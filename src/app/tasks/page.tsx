
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, LayoutDashboard, Menu, Trash2, Edit, X, Clock, User, CheckCircle, ListChecks, Loader, AlertTriangle } from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, collection, addDoc, onSnapshot, serverTimestamp, runTransaction, query, orderBy, deleteDoc, setLogLevel } from 'firebase/firestore';

// --- Componente Principal da Aplicação ---
export default function TasksPage() {
    // Estados de Inicialização e Configuração
    const [auth, setAuth] = useState<any>(null);
    const [db, setDb] = useState<any>(null);
    const [isFirebaseReady, setIsFirebaseReady] = useState(false);
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [userId, setUserId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Estados de Dados do Kanban
    const [murais, setMurais] = useState<any[]>([]);
    const [selectedMuralId, setSelectedMuralId] = useState<string | null>(null);
    const [boards, setBoards] = useState<any[]>([]);
    const [tasks, setTasks] = useState<any[]>([]);
    
    // Estados de UI/Modais
    const [isCreatingMural, setIsCreatingMural] = useState(false);
    const [isMuralModalOpen, setIsMuralModalOpen] = useState(false);
    const [newMuralName, setNewMuralName] = useState('');
    const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState<any | null>(null);

    // Estados para Drag & Drop Nativo
    const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
    const [draggedBoardId, setDraggedBoardId] = useState<string | null>(null);
    const [draggingType, setDraggingType] = useState<'task' | 'board' | null>(null);

    const appId = 'default-kanban-app-id';

    // 1. Inicialização do Firebase
    useEffect(() => {
        const firebaseConfig = {
            apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
            authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
            projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
            storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
            messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
            appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
            databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
        };

        if (!firebaseConfig.apiKey) {
            setError("Falha Crítica: Configuração do Firebase não encontrada nas variáveis de ambiente.");
            return;
        }

        try {
            const firebaseApp = initializeApp(firebaseConfig);
            const authInstance = getAuth(firebaseApp);
            const dbInstance = getFirestore(firebaseApp);
            setAuth(authInstance);
            setDb(dbInstance);
            setIsFirebaseReady(true);
        } catch (e: any) {
            console.error("Erro ao inicializar Firebase:", e);
            setError(`Falha ao inicializar os serviços do Firebase: ${e.message}`);
        }
    }, []);

    // 2. Autenticação
    useEffect(() => {
        if (!isFirebaseReady || !auth) return;

        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                setUserId(user.uid);
            } else {
                // Se não houver usuário, tenta login anônimo
                try {
                    const userCredential = await signInAnonymously(auth);
                    setUserId(userCredential.user.uid);
                } catch (e: any) {
                    console.error("Erro na autenticação anônima:", e);
                    setError(`Falha na autenticação: ${e.message}`);
                }
            }
            setIsAuthReady(true);
        });

        return () => unsubscribe();
    }, [isFirebaseReady, auth]);

    // 3. Subscrição dos Murais
    useEffect(() => {
        if (!isAuthReady || !db || !userId) return;

        const muraisRef = collection(db, `artifacts/${appId}/users/${userId}/murais`);
        const q = query(muraisRef, orderBy('createdAt', 'asc')); 

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const loadedMurais = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setMurais(loadedMurais);

            if (loadedMurais.length > 0 && !selectedMuralId) {
                setSelectedMuralId(loadedMurais[0].id);
            } else if (loadedMurais.length === 0) {
                setSelectedMuralId(null);
            }
        }, (e: any) => {
             console.error("Erro ao subscrever Murais:", e);
             setError(`Erro de Leitura nos Murais: ${e.code || e.message}`);
        });

        return () => unsubscribe();
    }, [isAuthReady, db, userId, appId, selectedMuralId]);

    // 4. Subscrição de Quadros e Tarefas do Mural Ativo
    useEffect(() => {
        if (!isAuthReady || !db || !userId || !selectedMuralId) {
            setBoards([]);
            setTasks([]);
            return;
        }

        const unsubscribeBoards = onSnapshot(
            query(collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/quadros`), orderBy('orderIndex', 'asc')),
            (snapshot) => setBoards(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
            (e: any) => {
                 console.error("Erro ao subscrever Quadros:", e);
                 setError(`Erro de Leitura nos Quadros: ${e.code || e.message}`);
            }
        );

        const unsubscribeTasks = onSnapshot(
            collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/tarefas`),
            (snapshot) => setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
            (e: any) => {
                 console.error("Erro ao subscrever Tarefas:", e);
                 setError(`Erro de Leitura nas Tarefas: ${e.code || e.message}`);
            }
        );

        return () => {
            unsubscribeBoards();
            unsubscribeTasks();
        };
    }, [isAuthReady, db, userId, appId, selectedMuralId]);

    // 5. CRUD de Murais - COM A CORREÇÃO
    const createMural = useCallback(async (name: string) => {
        if (!isAuthReady || !db || !userId) {
            console.error("Firebase não está pronto ou userId não está disponível.");
            return;
        }
        
        setIsCreatingMural(true);
        
        try {
            const muraisRef = collection(db, `artifacts/${appId}/users/${userId}/murais`);
            await addDoc(muraisRef, {
                name: name,
                ownerId: userId,
                createdAt: serverTimestamp(),
            });
            
            setIsMuralModalOpen(false);
            setNewMuralName('');
            
        } catch (e: any) {
            console.error("Erro ao criar mural:", e);
            setError(`Falha ao criar mural: ${e.message}`);
        } finally {
            setIsCreatingMural(false); 
        }
    }, [isAuthReady, db, userId, appId]);

    // Lógica de Drag & Drop e CRUD (demais funções)
    const getTasksByBoard = useMemo(() => {
        const tasksMap: { [key: string]: any[] } = {};
        boards.forEach(board => { tasksMap[board.id] = []; });
        tasks.forEach(task => {
            if (task.boardId && tasksMap[task.boardId]) {
                 tasksMap[task.boardId].push(task);
            }
        });
        Object.keys(tasksMap).forEach(boardId => {
            tasksMap[boardId].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
        });
        return tasksMap;
    }, [boards, tasks]);
    
    const handleDragStart = (e: React.DragEvent, id: string, type: 'task' | 'board') => {
        e.dataTransfer.setData('text/plain', id);
        e.dataTransfer.effectAllowed = 'move';
        if (type === 'task') setDraggedTaskId(id);
        else if (type === 'board') setDraggedBoardId(id);
        setDraggingType(type);
    };

    const handleDragEnd = () => {
        setDraggedTaskId(null);
        setDraggedBoardId(null);
        setDraggingType(null);
    };

    const handleBoardDrop = useCallback(async (e: React.DragEvent, dropBoardId: string) => {
        e.preventDefault();
        if (draggingType !== 'board' || !draggedBoardId || draggedBoardId === dropBoardId) return; 

        const dragBoardId = draggedBoardId;
        const currentBoards = boards.map(b => b.id);
        const dragIndex = currentBoards.indexOf(dragBoardId);
        const dropIndex = currentBoards.indexOf(dropBoardId);

        if (dragIndex === -1 || dropIndex === -1) return;

        let newBoards = Array.from(boards);
        const [removed] = newBoards.splice(dragIndex, 1);
        newBoards.splice(dropIndex, 0, removed);
        setBoards(newBoards);

        try {
            await runTransaction(db, async (transaction) => {
                const boardsRef = collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/quadros`);
                newBoards.forEach((board, index) => {
                    const docRef = doc(boardsRef, board.id);
                    transaction.update(docRef, { orderIndex: index }); 
                });
            });
        } catch (e: any) {
            console.error("Erro ao reordenar quadros (transação):", e);
            setError("Falha ao reordenar quadros.");
        }
    }, [boards, draggedBoardId, draggingType, db, userId, appId, selectedMuralId]);

    const handleTaskDrop = useCallback(async (e: React.DragEvent, dropBoardId: string, dropTaskId: string | null) => {
        e.preventDefault();
        if (draggingType !== 'task' || !draggedTaskId) return; 

        const dragTaskId = draggedTaskId;
        const sourceBoardId = tasks.find(t => t.id === dragTaskId)?.boardId;
        if (!sourceBoardId) return;

        try {
            await runTransaction(db, async (transaction) => {
                const tasksRef = collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/tarefas`);
                
                let sourceTasks = getTasksByBoard[sourceBoardId].filter(t => t.id !== dragTaskId);
                let destTasks = (sourceBoardId === dropBoardId) ? sourceTasks : [...getTasksByBoard[dropBoardId]];
                const taskToMove = tasks.find(t => t.id === dragTaskId);

                let newIndex = dropTaskId ? destTasks.findIndex(t => t.id === dropTaskId) : destTasks.length;
                if (newIndex === -1) newIndex = destTasks.length;

                destTasks.splice(newIndex, 0, taskToMove);

                destTasks.forEach((t, index) => {
                    const currentDocRef = doc(tasksRef, t.id);
                    if (t.id === dragTaskId) {
                        transaction.update(currentDocRef, { orderIndex: index, boardId: dropBoardId });
                    } else {
                        transaction.update(currentDocRef, { orderIndex: index });
                    }
                });

                if (sourceBoardId !== dropBoardId) {
                    sourceTasks.forEach((t, index) => {
                         const currentDocRef = doc(tasksRef, t.id);
                         transaction.update(currentDocRef, { orderIndex: index });
                    });
                }
            });
        } catch (e: any) {
            console.error("Erro na transação de D&D de tarefa:", e);
            setError("Falha na movimentação da tarefa.");
        }
    }, [draggedTaskId, draggingType, getTasksByBoard, tasks, db, userId, appId, selectedMuralId]);

    const addBoard = useCallback(async (name: string) => {
        if (!isAuthReady || !db || !userId || !selectedMuralId || !name.trim()) return;
        try {
            const boardsRef = collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/quadros`);
            const nextIndex = boards.length;
            await addDoc(boardsRef, {
                name: name,
                muralId: selectedMuralId,
                orderIndex: nextIndex,
                createdAt: serverTimestamp(),
            });
        } catch (e: any) {
            console.error("Erro ao adicionar quadro:", e);
            setError(`Falha ao criar quadro: ${e.message}`);
        }
    }, [isAuthReady, db, userId, appId, selectedMuralId, boards.length]);

    const addTask = useCallback(async (boardId: string, title: string) => {
        if (!isAuthReady || !db || !userId || !selectedMuralId || !title.trim()) return;
        try {
            const tasksRef = collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/tarefas`);
            const currentTasksInBoard = getTasksByBoard[boardId] || [];
            const nextIndex = currentTasksInBoard.length; 
            await addDoc(tasksRef, {
                title: title, boardId: boardId, orderIndex: nextIndex, status: "A fazer", assignedTo: userId,
                description: "", checklist: [], tags: [], createdAt: serverTimestamp(),
            });
        } catch (e: any) {
            console.error("Erro ao adicionar tarefa:", e);
            setError(`Falha ao criar tarefa: ${e.message}`);
        }
    }, [isAuthReady, db, userId, appId, selectedMuralId, getTasksByBoard]);

    const deleteTask = useCallback(async (taskId: string) => {
        if (!isAuthReady || !db || !userId || !selectedMuralId || !taskId) return;
        try {
            const taskRef = doc(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/tarefas`, taskId);
            await deleteDoc(taskRef);
        } catch (e: any) {
            console.error("Erro ao deletar tarefa:", e);
            setError(`Falha ao deletar tarefa: ${e.message}`);
        }
    }, [isAuthReady, db, userId, appId, selectedMuralId]);
    
    // --- Renderização ---
    if (!isAuthReady) {
         return (
             <div className="flex flex-col justify-center items-center h-screen bg-gray-50 p-6">
                 <Loader className="w-10 h-10 text-indigo-600 animate-spin" />
                 <p className="mt-4 text-indigo-700 font-semibold">Iniciando serviços de tarefas...</p>
                 {error && (
                     <div className="mt-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-xl max-w-sm text-center">
                          <AlertTriangle className="w-5 h-5 inline mr-2"/>
                          <span className="font-bold">Erro de Inicialização:</span> <span className="text-sm">{error}</span>
                     </div>
                 )}
             </div>
         );
    }
    
    const TaskCard = ({ task }: { task: any }) => (
        <div
            draggable={true}
            onDragStart={(e) => handleDragStart(e, task.id, 'task')}
            onDragEnd={handleDragEnd}
            onDragOver={(e) => e.preventDefault()} 
            onDrop={(e) => handleTaskDrop(e, task.boardId, task.id)}
            className={`bg-card p-3 rounded-lg border border-border/50 shadow-sm mb-3 cursor-pointer transition-shadow ${draggedTaskId === task.id ? 'shadow-lg ring-2 ring-primary' : ''}`}
            onClick={() => { setSelectedTask(task); setIsTaskModalOpen(true); }}
        >
            <p className="text-sm font-medium text-foreground break-words">{task.title}</p>
            <div className="flex items-center space-x-2 text-xs mt-2 text-muted-foreground">
                 {task.dueDate && <span className="flex items-center"><Clock className="w-3 h-3 mr-1" /> {new Date(task.dueDate.seconds * 1000).toLocaleDateString('pt-BR')}</span>}
                 {task.checklist?.length > 0 && <span className="flex items-center"><ListChecks className="w-3 h-3 mr-1" /> {task.checklist.filter((c: any) => c.completed).length}/{task.checklist.length}</span>}
                 {task.assignedTo && <span className="flex items-center"><User className="w-3 h-3 mr-1" /> Atribuído</span>}
            </div>
        </div>
    );

    const BoardList = ({ board, tasks }: { board: any, tasks: any[] }) => {
        const [isAddingTask, setIsAddingTask] = useState(false);
        const [newTaskTitle, setNewTaskTitle] = useState('');
        
        const handleAddTask = () => {
            if (newTaskTitle.trim()) {
                addTask(board.id, newTaskTitle);
                setNewTaskTitle('');
                setIsAddingTask(false);
            }
        };

        return (
            <div
                draggable={true}
                onDragStart={(e) => handleDragStart(e, board.id, 'board')}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => e.preventDefault()} 
                onDrop={(e) => handleBoardDrop(e, board.id)}
                className={`w-[300px] flex-shrink-0 mx-2 rounded-xl h-full max-h-full flex flex-col bg-accent/40 shadow-md ${draggedBoardId === board.id ? 'ring-2 ring-primary' : ''}`}
            >
                <div className="flex justify-between items-center mb-4 p-3 cursor-grab active:cursor-grabbing">
                    <h3 className="text-base font-bold text-foreground truncate">{board.name}</h3>
                    <Menu className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                </div>
                
                <div
                    onDragOver={(e) => e.preventDefault()} 
                    onDrop={(e) => handleTaskDrop(e, board.id, null)}
                    className="flex-1 overflow-y-auto min-h-[50px] px-3 pt-2 pb-1"
                >
                    {tasks.map((task) => <TaskCard key={task.id} task={task} />)}
                    {tasks.length === 0 && <div className="text-center p-8 text-sm text-muted-foreground">Arraste tarefas para aqui.</div>}
                </div>

                <div className="p-3 mt-auto flex-shrink-0">
                    {isAddingTask ? (
                        <div className="space-y-2">
                            <input type="text" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleAddTask()}
                                placeholder="Título da Tarefa..."
                                className="w-full p-2 border border-input bg-background rounded-md text-sm" autoFocus />
                            <div className="flex gap-2">
                                <button onClick={handleAddTask} className="flex-1 p-2 bg-primary text-primary-foreground rounded-md text-sm hover:bg-primary/90">Adicionar</button>
                                <button onClick={() => setIsAddingTask(false)} className="p-2 bg-secondary text-secondary-foreground rounded-md text-sm hover:bg-secondary/80"><X className="w-4 h-4" /></button>
                            </div>
                        </div>
                    ) : (
                        <button onClick={() => setIsAddingTask(true)} className="w-full p-2 text-sm text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-md flex items-center justify-center font-medium">
                            <Plus className="w-4 h-4 mr-2" /> Adicionar tarefa
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const MuralModal = () => (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
            <div className="bg-card p-6 rounded-xl shadow-2xl w-full max-w-md">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-foreground">Criar Novo Mural</h3>
                    <button onClick={() => setIsMuralModalOpen(false)}><X className="w-5 h-5 text-muted-foreground" /></button>
                </div>
                <label className="block text-sm font-medium text-foreground mb-2">Nome do Mural *</label>
                <input type="text" value={newMuralName} onChange={(e) => setNewMuralName(e.target.value)}
                    placeholder="Ex: Projeto Alpha" className="w-full p-3 border border-input bg-background rounded-lg"
                    onKeyDown={(e) => e.key === 'Enter' && createMural(newMuralName)} />
                <div className="mt-6 flex justify-end space-x-3">
                    <button onClick={() => setIsMuralModalOpen(false)} className="px-4 py-2 rounded-lg hover:bg-accent">Cancelar</button>
                    <button onClick={() => createMural(newMuralName)} disabled={!newMuralName.trim() || isCreatingMural}
                        className="px-4 py-2 rounded-lg text-primary-foreground bg-primary hover:bg-primary/90 disabled:bg-primary/50 flex items-center">
                        {isCreatingMural ? <Loader className="w-5 h-5 mr-2 animate-spin" /> : <Plus className="w-5 h-5 mr-2" />}
                        {isCreatingMural ? 'A Criar...' : 'Criar Mural'}
                    </button>
                </div>
            </div>
        </div>
    );

    const TaskDetailModal = () => {
        if (!selectedTask) return null;
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
                <div className="bg-card p-6 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="text-2xl font-bold text-foreground flex items-center"><CheckCircle className="w-6 h-6 mr-2 text-primary" /> {selectedTask.title}</h3>
                        <button onClick={() => setIsTaskModalOpen(false)}><X className="w-6 h-6 text-muted-foreground hover:text-destructive" /></button>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2">
                            <h4 className="text-lg font-semibold text-foreground mt-4 mb-2">Descrição</h4>
                            <div className="bg-background p-3 rounded-lg min-h-[100px] text-muted-foreground border">
                                {selectedTask.description || "Adicionar uma descrição detalhada da tarefa."}
                            </div>
                            <h4 className="text-lg font-semibold text-foreground mt-6 mb-2 flex items-center"><ListChecks className="w-5 h-5 mr-2" /> Checklist</h4>
                            <p className="text-sm text-muted-foreground italic">Funcionalidade de Checklist em desenvolvimento...</p>
                        </div>
                        <div className="lg:col-span-1 space-y-4">
                            <div className="p-3 bg-accent/50 rounded-lg"><p className="text-sm font-medium text-foreground mb-1">Status:</p><span className="inline-block px-3 py-1 text-xs font-semibold bg-green-500/20 text-green-400 rounded-full">{selectedTask.status}</span></div>
                            <div className="p-3 bg-accent/50 rounded-lg"><p className="text-sm font-medium text-foreground mb-1">Data de Entrega:</p><span className="text-sm">{selectedTask.dueDate ? new Date(selectedTask.dueDate.seconds * 1000).toLocaleDateString('pt-BR') : 'Não definida'}</span></div>
                            <div className="p-3 bg-accent/50 rounded-lg"><p className="text-sm font-medium text-foreground mb-1">Responsável:</p><span className="text-sm flex items-center"><User className="w-4 h-4 mr-1" /> {selectedTask.assignedTo === userId ? 'Você' : `Utilizador...`}</span></div>
                            <button onClick={() => { if(window.confirm('Tem a certeza?')) { deleteTask(selectedTask.id); setIsTaskModalOpen(false); }}}
                                className="w-full mt-4 flex items-center justify-center p-3 bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 transition">
                                <Trash2 className="w-5 h-5 mr-2" /> Excluir Tarefa
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-background font-sans flex antialiased text-foreground">
            {isMuralModalOpen && <MuralModal />}
            {isTaskModalOpen && <TaskDetailModal />}

            <div className="w-64 bg-card border-r border-border flex flex-col p-4 shadow-xl flex-shrink-0">
                <h1 className="text-2xl font-bold text-primary mb-6 flex items-center"><LayoutDashboard className="w-6 h-6 mr-2" /> Murais</h1>
                <p className="text-xs text-muted-foreground mb-4 truncate">ID de Utilizador: {userId ? userId.substring(0, 8) + '...' : 'Carregando...'}</p>
                <div className="flex-1 overflow-y-auto space-y-2">
                    {murais.map(mural => (
                        <button key={mural.id} onClick={() => setSelectedMuralId(mural.id)}
                            className={`w-full text-left p-3 rounded-lg transition duration-150 flex items-center truncate ${selectedMuralId === mural.id ? 'bg-primary/10 text-primary font-bold border-l-4 border-primary' : 'hover:bg-accent'}`}>
                            {mural.name}
                        </button>
                    ))}
                </div>
                <button onClick={() => setIsMuralModalOpen(true)}
                    className="mt-4 w-full p-3 bg-primary text-primary-foreground rounded-lg shadow-md hover:bg-primary/90 transition flex items-center justify-center font-semibold" disabled={!isAuthReady}>
                    <Plus className="w-5 h-5 mr-2" /> Criar Mural
                </button>
            </div>

            <div className="flex-1 flex flex-col min-w-0">
                <header className="bg-card p-4 border-b border-border shadow-sm flex justify-between items-center flex-shrink-0">
                    <h2 className="text-xl font-bold text-foreground truncate">{murais.find(m => m.id === selectedMuralId)?.name || 'Nenhum Mural Selecionado'}</h2>
                    <button onClick={() => addBoard("Novo Quadro")} className="p-2 bg-primary text-primary-foreground rounded-full shadow-lg hover:bg-primary/90 transition disabled:opacity-50" disabled={!selectedMuralId || !isAuthReady} title="Criar Novo Quadro">
                        <Plus className="w-5 h-5" />
                    </button>
                </header>

                <main className="flex-1 overflow-x-auto p-4 flex" onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}>
                    {!selectedMuralId && murais.length === 0 ? (
                        <div className="flex flex-col items-center justify-center w-full h-full text-muted-foreground">
                             <LayoutDashboard className="w-16 h-16 mb-4" />
                             <p className="text-xl font-semibold">Crie o seu primeiro mural de tarefas!</p>
                             <p className="text-sm mt-2">Clique em "Criar Mural" no menu lateral para começar.</p>
                        </div>
                    ) : (
                        <div className="flex flex-row items-start h-full min-h-full">
                            {boards.map((board) => (
                                <BoardList key={board.id} board={board} tasks={getTasksByBoard[board.id] || []} />
                            ))}
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
};
