
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, LayoutDashboard, Menu, Trash2, Edit, X, Clock, User, CheckCircle, ListChecks, Loader, AlertTriangle } from 'lucide-react';

// --- Configurações de Firebase e Variáveis Globais ---
// Utilizamos variáveis globais fornecidas pelo ambiente Canvas
const firebaseConfig = (() => {
    try {
        if (typeof __firebase_config === 'string' && __firebase_config) {
            return JSON.parse(__firebase_config);
        }
        return {
            apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
            authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
            projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
            storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
            messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
            appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
            databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
        };
    } catch (e) {
        console.error("Erro ao parsear __firebase_config:", e);
        return {};
    }
})();
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-kanban-app-id';
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, collection, addDoc, onSnapshot, serverTimestamp, runTransaction, query, orderBy, deleteDoc, setLogLevel } from 'firebase/firestore';

setLogLevel('error'); 

// --- Componente Principal da Aplicação (App) ---
const TasksPage = () => {
    // 1. Estados de Inicialização
    const [auth, setAuth] = useState(null);
    const [db, setDb] = useState(null);
    const [isFirebaseReady, setIsFirebaseReady] = useState(false);
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [userId, setUserId] = useState(null);
    const [error, setError] = useState(null);

    // 2. Estados do Kanban
    const [murais, setMurais] = useState([]);
    const [selectedMuralId, setSelectedMuralId] = useState(null);
    const [boards, setBoards] = useState([]); // Quadros/Listas do Mural Selecionado
    const [tasks, setTasks] = useState([]); // Tarefas do Mural Selecionado
    
    // 3. Estados de UX/Modais
    const [isCreatingMural, setIsCreatingMural] = useState(false); // CRÍTICO: Estado para corrigir o erro de loading
    const [isMuralModalOpen, setIsMuralModalOpen] = useState(false);
    const [newMuralName, setNewMuralName] = useState('');
    
    // 4. Estado do Modal de Tarefa
    const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState(null);

    // 5. Estados para D&D Nativo
    const [draggedTaskId, setDraggedTaskId] = useState(null);
    const [draggedBoardId, setDraggedBoardId] = useState(null);
    const [draggingType, setDraggingType] = useState(null); // 'task' ou 'board'


    // --- 1. Inicialização do Firebase e Autenticação ---
    useEffect(() => {
        if (Object.keys(firebaseConfig).length === 0 || !firebaseConfig.apiKey) {
            setError("Falha Crítica: Configuração do Firebase não encontrada ou inválida.");
            return;
        }

        try {
            const firebaseApp = initializeApp(firebaseConfig);
            const authInstance = getAuth(firebaseApp);
            const dbInstance = getFirestore(firebaseApp);
            setAuth(authInstance);
            setDb(dbInstance);
            setIsFirebaseReady(true);
        } catch (e) {
            console.error("Erro ao inicializar Firebase:", e);
            setError(`Falha ao inicializar os serviços do Firebase: ${e.message}`);
        }
    }, []);

    useEffect(() => {
        if (!isFirebaseReady || !auth || !db) return;

        const authenticate = async () => {
            try {
                if (initialAuthToken) {
                    await signInWithCustomToken(auth, initialAuthToken);
                } else {
                    await signInAnonymously(auth); 
                }
            } catch (e) {
                console.error("Erro na autenticação:", e);
            }
        };

        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                setUserId(user.uid);
            } else {
                setUserId(null);
            }
            // CRÍTICO: Libera as operações de BD APENAS após a autenticação
            setIsAuthReady(true);
        });

        if (auth.currentUser) {
            setUserId(auth.currentUser.uid);
            setIsAuthReady(true);
        } else {
            authenticate();
        }
        
        return () => unsubscribe(); 
    }, [auth, db, isFirebaseReady]);

    // --- 2. Subscrição dos Murais (Menu Lateral) ---
    useEffect(() => {
        if (!isAuthReady || !db || !userId) return;

        const muraisRef = collection(db, `artifacts/${appId}/users/${userId}/murais`);
        const q = query(muraisRef, orderBy('createdAt', 'asc')); 

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const loadedMurais = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setMurais(loadedMurais);

            if (loadedMurais.length > 0 && !selectedMuralId) {
                setSelectedMuralId(loadedMurais[0].id);
            } else if (loadedMurais.length === 0) {
                setSelectedMuralId(null);
            }
        }, (e) => {
             console.error("Erro ao subscrever Murais:", e);
             setError(`Erro de Leitura nos Murais: ${e.code || e.message}`);
        });

        return () => unsubscribe();
    }, [isAuthReady, db, userId, appId, selectedMuralId]);

    // --- 3. Subscrição de Quadros e Tarefas (Mural Selecionado) ---
    useEffect(() => {
        if (!isAuthReady || !db || !userId || !selectedMuralId) {
            setBoards([]);
            setTasks([]);
            return;
        }

        const unsubscribeBoards = onSnapshot(
            query(
                collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/quadros`),
                orderBy('orderIndex', 'asc') 
            ),
            (snapshot) => {
                const loadedBoards = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setBoards(loadedBoards);
            },
            (e) => {
                 console.error("Erro ao subscrever Quadros:", e);
                 setError(`Erro de Leitura nos Quadros: ${e.code || e.message}`);
            }
        );

        const unsubscribeTasks = onSnapshot(
            collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/tarefas`),
            (snapshot) => {
                const loadedTasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setTasks(loadedTasks);
            },
            (e) => {
                 console.error("Erro ao subscrever Tarefas:", e);
                 setError(`Erro de Leitura nas Tarefas: ${e.code || e.message}`);
            }
        );

        return () => {
            unsubscribeBoards();
            unsubscribeTasks();
        };
    }, [isAuthReady, db, userId, appId, selectedMuralId]);


    // --- 4. CRUD de Murais (Correção do Carregamento) ---
    const createMural = useCallback(async (name) => {
        if (!isAuthReady || !db || !userId) {
            console.error("Firebase não está pronto ou userId não está disponível.");
            return;
        }
        
        setIsCreatingMural(true); // INÍCIO DO CARREGAMENTO
        
        try {
            const muraisRef = collection(db, `artifacts/${appId}/users/${userId}/murais`);
            const newMural = {
                name: name,
                ownerId: userId,
                createdAt: serverTimestamp(),
            };
            const newMuralDoc = await addDoc(muraisRef, newMural);

            // Adiciona quadros padrão
            const quadrosRef = collection(db, `artifacts/${appId}/users/${userId}/murais/${newMuralDoc.id}/quadros`);
            const defaultBoards = ["A Fazer", "Em Andamento", "Concluído"];
            for (let i = 0; i < defaultBoards.length; i++) {
                await addDoc(quadrosRef, {
                    name: defaultBoards[i],
                    muralId: newMuralDoc.id,
                    orderIndex: i,
                    createdAt: serverTimestamp(),
                });
            }

            setSelectedMuralId(newMuralDoc.id); // Seleciona o novo mural
            setIsMuralModalOpen(false);
            setNewMuralName('');
        } catch (e) {
            console.error("Erro ao criar mural:", e);
            setError(`Falha ao criar mural: ${e.message}`);
        } finally {
            setIsCreatingMural(false);
        }
    }, [isAuthReady, db, userId, appId]);

    // --- 5. Lógica de Drag & Drop NATIVO ---

    // Mapeia tarefas por quadro para renderização eficiente e já ordenadas
    const getTasksByBoard = useMemo(() => {
        const tasksMap = {};
        boards.forEach(board => {
            tasksMap[board.id] = [];
        });
        tasks.forEach(task => {
            if (task.boardId && tasksMap[task.boardId]) {
                 tasksMap[task.boardId].push(task);
            }
        });
        // Ordena internamente as tarefas para refletir o orderIndex
        Object.keys(tasksMap).forEach(boardId => {
            tasksMap[boardId].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
        });
        return tasksMap;
    }, [boards, tasks]);
    
    // Drag Start (Inicia o arrasto)
    const handleDragStart = (e, id, type) => {
        e.dataTransfer.setData('text/plain', id);
        e.dataTransfer.effectAllowed = 'move';
        if (type === 'task') {
            setDraggedTaskId(id);
            setDraggingType('task');
        } else if (type === 'board') {
            setDraggedBoardId(id);
            setDraggingType('board');
        }
    };

    // Drag End (Limpa os estados de arrasto)
    const handleDragEnd = () => {
        setDraggedTaskId(null);
        setDraggedBoardId(null);
        setDraggingType(null);
    };

    // Drop de Quadro (Reordenamento Horizontal)
    const handleBoardDrop = useCallback(async (e, dropBoardId) => {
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
        
        setBoards(newBoards); // Atualização local otimista

        // Atualização do Firestore via transação para garantir a ordem
        try {
            await runTransaction(db, async (transaction) => {
                const boardsRef = collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/quadros`);
                
                newBoards.forEach((board, index) => {
                    const docRef = doc(boardsRef, board.id);
                    transaction.update(docRef, { orderIndex: index }); 
                });
            });
        } catch (e) {
            console.error("Erro ao reordenar quadros (transação):", e);
            setError("Falha ao reordenar quadros.");
            // Reverter a UI em caso de erro
            setBoards(boards);
        }
    }, [boards, draggedBoardId, draggingType, db, userId, appId, selectedMuralId]);


    // Drop de Tarefa (Reordenamento Vertical e Entre Quadros)
    const handleTaskDrop = useCallback(async (e, dropBoardId, dropTaskId) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (draggingType !== 'task' || !draggedTaskId) return; 

        const dragTaskId = draggedTaskId;
        const sourceBoardId = tasks.find(t => t.id === dragTaskId)?.boardId;
        if (!sourceBoardId) return;

        try {
            await runTransaction(db, async (transaction) => {
                const tasksRef = collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/tarefas`);
                
                // Obter as listas de tarefas atuais
                const sourceTasks = getTasksByBoard[sourceBoardId].filter(t => t.id !== dragTaskId);
                const destTasks = sourceBoardId === dropBoardId ? sourceTasks : [...getTasksByBoard[dropBoardId]];
                
                const taskToMove = tasks.find(t => t.id === dragTaskId);
                if(!taskToMove) return;

                // Encontrar o índice de destino
                let newIndex = destTasks.length; // Padrão: final da lista
                if (dropTaskId) {
                    const dropIndex = destTasks.findIndex(t => t.id === dropTaskId);
                    if (dropIndex !== -1) {
                        newIndex = dropIndex;
                    }
                }
                
                // Adicionar a tarefa movida na nova posição
                destTasks.splice(newIndex, 0, taskToMove);

                // Reindexar o quadro de destino
                destTasks.forEach((t, index) => {
                    const currentDocRef = doc(tasksRef, t.id);
                    const isMovedTask = t.id === dragTaskId;
                    transaction.update(currentDocRef, { 
                        orderIndex: index,
                        ...(isMovedTask && { boardId: dropBoardId })
                    });
                });
                
                // Se mudou de quadro, reindexar o quadro de origem
                if (sourceBoardId !== dropBoardId) {
                    sourceTasks.forEach((t, index) => {
                         const currentDocRef = doc(tasksRef, t.id);
                         transaction.update(currentDocRef, { orderIndex: index });
                    });
                }
            });
        } catch (e) {
            console.error("Erro na transação de D&D de tarefa:", e);
            setError("Falha na movimentação da tarefa.");
        }
    }, [draggedTaskId, draggingType, getTasksByBoard, tasks, db, userId, appId, selectedMuralId]);


    // --- 6. Funções CRUD de Quadro e Tarefa ---
    const addBoard = useCallback(async (name) => {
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
        } catch (e) {
            console.error("Erro ao adicionar quadro:", e);
            setError(`Falha ao criar quadro: ${e.message}`);
        }
    }, [isAuthReady, db, userId, appId, selectedMuralId, boards.length]);

    const addTask = useCallback(async (boardId, title) => {
        if (!isAuthReady || !db || !userId || !selectedMuralId || !title.trim()) return;
        
        try {
            const tasksRef = collection(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/tarefas`);
            const currentTasksInBoard = getTasksByBoard[boardId] || [];
            const nextIndex = currentTasksInBoard.length; 
            
            await addDoc(tasksRef, {
                title: title,
                boardId: boardId,
                orderIndex: nextIndex,
                status: "A fazer", // Estado inicial
                assignedTo: userId,
                description: "",
                checklist: [],
                tags: [],
                createdAt: serverTimestamp(),
            });
        } catch (e) {
            console.error("Erro ao adicionar tarefa:", e);
            setError(`Falha ao criar tarefa: ${e.message}`);
        }
    }, [isAuthReady, db, userId, appId, selectedMuralId, getTasksByBoard]);

    const deleteTask = useCallback(async (taskId) => {
        if (!isAuthReady || !db || !userId || !selectedMuralId || !taskId) return;
        try {
            const taskRef = doc(db, `artifacts/${appId}/users/${userId}/murais/${selectedMuralId}/tarefas`, taskId);
            await deleteDoc(taskRef);
        } catch (e) {
            console.error("Erro ao deletar tarefa:", e);
            setError(`Falha ao deletar tarefa: ${e.message}`);
        }
    }, [isAuthReady, db, userId, appId, selectedMuralId]);


    // --- Componentes de Renderização do Kanban ---

    const TaskCard = ({ task }) => {
        const isCurrentlyDragged = draggedTaskId === task.id;
        
        return (
            <div
                draggable={true}
                onDragStart={(e) => handleDragStart(e, task.id, 'task')}
                onDragEnd={handleDragEnd}
                // Permite soltar tarefas sobre outras tarefas (para reordenamento vertical)
                onDragOver={(e) => e.preventDefault()} 
                onDrop={(e) => handleTaskDrop(e, task.boardId, task.id)} 
                
                className={`
                    bg-white p-3 rounded-xl shadow-md mb-3 cursor-pointer transition duration-150 border-2
                    ${isCurrentlyDragged ? 'border-dashed border-indigo-500 opacity-50' : 'hover:bg-gray-50 border-white'}
                    ${draggingType === 'task' && !isCurrentlyDragged ? 'hover:scale-[1.02] transform' : ''}
                `}
                onClick={() => {
                    setSelectedTask(task); 
                    setIsTaskModalOpen(true);
                }}
            >
                <div className="flex justify-between items-start">
                    <h4 className="text-sm font-semibold text-gray-800 break-words">{task.title}</h4>
                </div>
                <div className="flex items-center space-x-2 text-xs mt-2 text-gray-500">
                     {task.dueDate?.seconds && <span className="flex items-center"><Clock className="w-3 h-3 mr-1" /> {new Date(task.dueDate.seconds * 1000).toLocaleDateString('pt-BR')}</span>}
                     {task.checklist?.length > 0 && <span className="flex items-center"><ListChecks className="w-3 h-3 mr-1" /> {task.checklist.filter(c => c.completed).length}/{task.checklist.length}</span>}
                     {task.assignedTo && <span className="flex items-center"><User className="w-3 h-3 mr-1" /> Atribuído</span>}
                </div>
            </div>
        );
    };

    const BoardList = ({ board }) => {
        const [isAddingTask, setIsAddingTask] = useState(false);
        const [newTaskTitle, setNewTaskTitle] = useState('');
        
        const handleAddTask = () => {
            if (newTaskTitle.trim()) {
                addTask(board.id, newTaskTitle);
                setNewTaskTitle('');
                setIsAddingTask(false);
            }
        };
        
        const isDraggingBoard = draggedBoardId === board.id;
        const boardTasks = getTasksByBoard[board.id] || [];

        return (
            <div
                draggable={true}
                onDragStart={(e) => handleDragStart(e, board.id, 'board')}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => e.preventDefault()} 
                onDrop={(e) => handleBoardDrop(e, board.id)} 
                
                className={`
                    w-[300px] flex-shrink-0 mx-2 p-3 rounded-xl shadow-lg h-full max-h-full flex flex-col 
                    transition duration-150 transform cursor-grab
                    ${isDraggingBoard ? 'bg-indigo-200/80 border-2 border-dashed border-indigo-700 opacity-70' : 'bg-gray-100'}
                    ${draggingType === 'board' && !isDraggingBoard ? 'hover:scale-[1.02]' : ''}
                `}
            >
                <div className="flex justify-between items-center mb-4 p-1">
                    <h3 className="text-base font-bold text-gray-700 truncate">{board.name}</h3>
                    <Menu className="w-4 h-4 text-gray-400 hover:text-gray-600 cursor-pointer" />
                </div>
                
                <div
                    onDragOver={(e) => e.preventDefault()} 
                    onDrop={(e) => handleTaskDrop(e, board.id, null)} 
                    className={`
                        flex-1 overflow-y-auto min-h-[50px] p-1 transition duration-150 
                        ${draggedTaskId ? 'hover:bg-indigo-50/50 rounded-lg' : ''}
                    `}
                >
                    {boardTasks.map((task) => (
                        <TaskCard key={task.id} task={task} />
                    ))}
                    {boardTasks.length === 0 && !draggedTaskId && (
                        <div className="text-center p-8 text-sm text-gray-400">
                             Arraste tarefas para aqui ou adicione uma nova.
                        </div>
                    )}
                </div>

                <div className="mt-4 flex-shrink-0">
                    {isAddingTask ? (
                        <div className="space-y-2">
                            <input
                                type="text"
                                value={newTaskTitle}
                                onChange={(e) => setNewTaskTitle(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleAddTask()}
                                placeholder="Título da Tarefa..."
                                className="w-full p-3 border border-indigo-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                autoFocus
                            />
                            <div className="flex justify-between">
                                <button onClick={handleAddTask} className="flex-1 mr-1 p-3 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 transition">
                                    Adicionar
                                </button>
                                <button onClick={() => setIsAddingTask(false)} className="p-3 bg-gray-300 text-gray-800 rounded-lg text-sm hover:bg-gray-400 transition">
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={() => setIsAddingTask(true)}
                            className="w-full p-3 text-sm text-gray-600 hover:text-indigo-600 hover:bg-indigo-100 rounded-lg transition duration-150 flex items-center justify-center font-medium"
                        >
                            <Plus className="w-4 h-4 mr-2" /> Adicionar outra tarefa
                        </button>
                    )}
                </div>
            </div>
        );
    };

    // --- Layout Principal ---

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
    
    // --- Modais ---
    const MuralModal = () => {
        if (!isMuralModalOpen) return null;
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
                <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-md">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-xl font-bold text-indigo-800">Criar Novo Mural de Tarefas</h3>
                        <button onClick={() => setIsMuralModalOpen(false)}><X className="w-5 h-5 text-gray-500" /></button>
                    </div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Nome do Mural *</label>
                    <input
                        type="text"
                        value={newMuralName}
                        onChange={(e) => setNewMuralName(e.target.value)}
                        placeholder="Ex: Projeto Alpha"
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
                    />
                    <div className="mt-6 flex justify-end space-x-3">
                        <button onClick={() => setIsMuralModalOpen(false)} className="px-4 py-2 text-gray-600 rounded-lg hover:bg-gray-100">
                            Cancelar
                        </button>
                        <button
                            onClick={() => createMural(newMuralName)}
                            disabled={!newMuralName.trim() || isCreatingMural}
                            className={`px-4 py-2 rounded-lg text-white font-semibold transition duration-150 ${isCreatingMural ? 'bg-indigo-400' : 'bg-indigo-600 hover:bg-indigo-700'} flex items-center`}
                        >
                            {/* CRÍTICO: Correção do Carregamento */}
                            {isCreatingMural ? <Loader className="w-5 h-5 mr-2 animate-spin" /> : <Plus className="w-5 h-5 mr-2" />}
                            {isCreatingMural ? 'A Criar...' : 'Criar Mural'}
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const TaskDetailModal = () => {
        if (!isTaskModalOpen || !selectedTask) return null;
        
        const dueDate = selectedTask.dueDate?.seconds 
            ? new Date(selectedTask.dueDate.seconds * 1000).toLocaleDateString('pt-BR') 
            : 'Não definida';

        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
                <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="text-2xl font-bold text-gray-800 flex items-center"><CheckCircle className="w-6 h-6 mr-2 text-indigo-600" /> {selectedTask.title}</h3>
                        <button onClick={() => setIsTaskModalOpen(false)}><X className="w-6 h-6 text-gray-500 hover:text-red-500" /></button>
                    </div>
                    
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2">
                            <h4 className="text-lg font-semibold text-gray-700 mt-4 mb-2">Descrição</h4>
                            <div className="bg-gray-50 p-3 rounded-lg min-h-[100px] text-gray-600 border border-gray-200">
                                {selectedTask.description || "Adicionar uma descrição detalhada da tarefa."}
                            </div>
                            
                            <h4 className="text-lg font-semibold text-gray-700 mt-6 mb-2 flex items-center"><ListChecks className="w-5 h-5 mr-2" /> Checklist</h4>
                            <div className="space-y-2">
                                <p className="text-sm text-gray-500 italic">Funcionalidade de Checklist em desenvolvimento...</p>
                            </div>
                            
                            <h4 className="text-lg font-semibold text-gray-700 mt-6 mb-2">Comentários</h4>
                            <div className="space-y-2">
                                <p className="text-sm text-gray-500 italic">Funcionalidade de Comentários em desenvolvimento...</p>
                            </div>
                        </div>

                        <div className="lg:col-span-1 space-y-4">
                            <div className="p-3 bg-indigo-50 rounded-lg">
                                <p className="text-sm font-medium text-indigo-700 mb-1">Status:</p>
                                <span className="inline-block px-3 py-1 text-xs font-semibold bg-green-200 text-green-800 rounded-full">{selectedTask.status}</span>
                            </div>
                            <div className="p-3 bg-indigo-50 rounded-lg">
                                <p className="text-sm font-medium text-indigo-700 mb-1">Data de Entrega:</p>
                                <span className="text-sm text-gray-800">{dueDate}</span>
                            </div>
                            <div className="p-3 bg-indigo-50 rounded-lg">
                                <p className="text-sm font-medium text-indigo-700 mb-1">Responsável:</p>
                                <span className="text-sm text-gray-800 flex items-center"><User className="w-4 h-4 mr-1" /> {selectedTask.assignedTo === userId ? 'Você' : `Usuário ${selectedTask.assignedTo.substring(0, 4)}...`}</span>
                            </div>
                            <button 
                                onClick={() => { 
                                    if(window.confirm('Tem certeza que deseja deletar esta tarefa?')) {
                                        deleteTask(selectedTask.id); 
                                        setIsTaskModalOpen(false);
                                    }
                                }}
                                className="w-full mt-4 flex items-center justify-center p-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition"
                            >
                                <Trash2 className="w-5 h-5 mr-2" /> Excluir Tarefa
                            </button>
                        </div>
                    </div>

                </div>
            </div>
        );
    };


    return (
        <div className="min-h-screen bg-gray-100 font-sans flex antialiased">
            <MuralModal />
            <TaskDetailModal />

            {/* Menu Lateral de Murais */}
            <div className="w-64 bg-white border-r border-gray-200 flex flex-col p-4 shadow-xl flex-shrink-0">
                <h1 className="text-2xl font-bold text-indigo-800 mb-6 flex items-center"><LayoutDashboard className="w-6 h-6 mr-2" /> Murais</h1>
                <p className="text-xs text-gray-500 mb-4 truncate">ID de Usuário: {userId ? userId.substring(0, 8) + '...' : 'Carregando...'}</p>
                <div className="flex-1 overflow-y-auto space-y-2">
                    {murais.map(mural => (
                        <button
                            key={mural.id}
                            onClick={() => setSelectedMuralId(mural.id)}
                            className={`w-full text-left p-3 rounded-lg transition duration-150 flex items-center truncate ${selectedMuralId === mural.id ? 'bg-indigo-100 text-indigo-700 font-bold border-l-4 border-indigo-600' : 'text-gray-600 hover:bg-gray-50'}`}
                        >
                            {mural.name}
                        </button>
                    ))}
                </div>
                <button
                    onClick={() => setIsMuralModalOpen(true)}
                    className="mt-4 w-full p-3 bg-indigo-600 text-white rounded-lg shadow-md hover:bg-indigo-700 transition flex items-center justify-center font-semibold"
                    disabled={!isAuthReady}
                >
                    <Plus className="w-5 h-5 mr-2" /> Criar Mural
                </button>
            </div>

            {/* Área Principal do Kanban */}
            <div className="flex-1 flex flex-col min-w-0">
                <header className="bg-white p-4 border-b border-gray-200 shadow-md flex justify-between items-center flex-shrink-0">
                    <h2 className="text-xl font-bold text-gray-800 truncate">
                        {murais.find(m => m.id === selectedMuralId)?.name || 'Nenhum Mural Selecionado'}
                    </h2>
                    <button
                        onClick={() => addBoard("Novo Quadro")}
                        className="p-3 bg-green-500 text-white rounded-full shadow-lg hover:bg-green-600 transition disabled:opacity-50"
                        disabled={!selectedMuralId || !isAuthReady}
                        title="Criar Novo Quadro"
                    >
                        <Plus className="w-5 h-5" />
                    </button>
                </header>

                <main 
                    className="flex-1 overflow-x-auto p-4 flex"
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                    onDrop={() => {}}
                >
                    {!selectedMuralId && murais.length > 0 && (
                        <div className="flex flex-col items-center justify-center w-full h-full text-gray-500">
                            <Loader className="w-16 h-16 mb-4 animate-spin" />
                            <p className="text-xl font-semibold">Carregando mural...</p>
                        </div>
                    )}
                    {!selectedMuralId && murais.length === 0 ? (
                        <div className="flex flex-col items-center justify-center w-full h-full text-gray-500">
                             <LayoutDashboard className="w-16 h-16 mb-4" />
                             <p className="text-xl font-semibold">Crie seu primeiro mural de tarefas!</p>
                             <p className="text-sm mt-2">Clique em "Criar Mural" no menu lateral para começar.</p>
                        </div>
                    ) : (
                        <div className="flex flex-row items-start h-full min-h-full">
                            {boards.map((board) => (
                                <BoardList 
                                    key={board.id} 
                                    board={board} 
                                />
                            ))}
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
};

export default TasksPage;
