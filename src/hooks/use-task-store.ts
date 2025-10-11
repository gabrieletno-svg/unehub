'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  onSnapshot,
  doc,
  writeBatch,
  addDoc,
  updateDoc,
  runTransaction,
  serverTimestamp,
  orderBy,
  where,
  getDocs,
  Timestamp,
  deleteDoc,
} from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import type { Tarefa as Task, Quadro as Column, Mural } from '@/lib/types';
import { type OnDragEndResponder } from 'react-beautiful-dnd';


type MuralMap = Record<string, Mural>;
type ColumnMap = Record<string, Column>;
type TaskMap = Record<string, Task>;

type TaskStoreState = {
  murais: Mural[];
  columns: ColumnMap;
  tasks: TaskMap;
  isLoadingMurais: boolean;
  isLoadingMuralContent: boolean;
  createMural: (name: string) => Promise<string | null>;
  createQuadro: (name: string) => Promise<void>;
  addTask: (columnId: string, taskTitle: string) => Promise<void>;
  updateTask: (taskId: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  updateTaskStatus: (taskId: string, currentStatus: Task['status']) => Promise<void>;
  onDragEnd: OnDragEndResponder;
};

export function useTaskStore(activeMuralId: string | null): TaskStoreState {
  const { firestore: db, user: currentUser, isAuthReady } = useFirebase();

  const [murais, setMurais] = useState<Mural[]>([]);
  const [columns, setColumns] = useState<ColumnMap>({});
  const [tasks, setTasks] = useState<TaskMap>({});
  const [isLoadingMurais, setIsLoadingMurais] = useState(true);
  const [isLoadingMuralContent, setIsLoadingMuralContent] = useState(false);

  // Effect to load user's murals
  useEffect(() => {
    if (!isAuthReady || !db || !currentUser) {
      setIsLoadingMurais(true);
      return;
    }

    const muraisQuery = query(
        collection(db, `users/${currentUser.uid}/murais`),
        orderBy('createdAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(muraisQuery, (snapshot) => {
        const loadedMurais = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Mural));
        setMurais(loadedMurais);
        setIsLoadingMurais(false);
    }, (error) => {
        console.error("Error listening to murais:", error);
        setIsLoadingMurais(false);
    });

    return () => unsubscribe();
  }, [isAuthReady, currentUser, db]);

  // Effect to load the active mural's content (columns and tasks)
  useEffect(() => {
    if (!activeMuralId || !db || !currentUser) {
      setColumns({});
      setTasks({});
      setIsLoadingMuralContent(false);
      return;
    }

    setIsLoadingMuralContent(true);

    const columnsQuery = query(
      collection(db, `users/${currentUser.uid}/murais/${activeMuralId}/quadros`),
      orderBy('orderIndex', 'asc')
    );
    const tasksQuery = query(
      collection(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas`)
    );

    const unsubCols = onSnapshot(columnsQuery, (snapshot) => {
      const newColumns = snapshot.docs.reduce((acc, doc) => {
        acc[doc.id] = { id: doc.id, ...doc.data() } as Column;
        return acc;
      }, {} as ColumnMap);
      setColumns(newColumns);
      // Only set loading to false after columns are loaded, as they are primary
      setIsLoadingMuralContent(false); 
    }, (error) => {
        console.error(`Error listening to columns for mural ${activeMuralId}:`, error);
        setIsLoadingMuralContent(false);
    });

    const unsubTasks = onSnapshot(tasksQuery, (snapshot) => {
      const newTasks = snapshot.docs.reduce((acc, doc) => {
        acc[doc.id] = { id: doc.id, ...doc.data() } as Task;
        return acc;
      }, {} as TaskMap);
      setTasks(newTasks);
    }, (error) => {
        console.error(`Error listening to tasks for mural ${activeMuralId}:`, error);
    });

    return () => {
      unsubCols();
      unsubTasks();
    };
  }, [db, currentUser, activeMuralId]);

 const createMural = useCallback(async (name: string): Promise<string | null> => {
    if (!db || !currentUser || !name.trim()) {
        throw new Error("Utilizador não autenticado ou nome do mural inválido.");
    }
    
    const muralCollectionRef = collection(db, `users/${currentUser.uid}/murais`);
    
    // Check if a mural with the same name already exists to prevent duplicates
    const existingMuralQuery = query(muralCollectionRef, where("name", "==", name.trim()));
    const existingMuralSnapshot = await getDocs(existingMuralQuery);
    if (!existingMuralSnapshot.empty) {
        throw new Error(`Um mural com o nome "${name}" já existe.`);
    }

    const newMuralDocRef = await addDoc(muralCollectionRef, {
        name,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp()
    });

    return newMuralDocRef.id;
  }, [db, currentUser]);
  
  const createQuadro = useCallback(async (name: string) => {
    if (!db || !currentUser || !activeMuralId) throw new Error("Utilizador ou mural não está ativo");
    
    const quadrosCollectionRef = collection(db, `users/${currentUser.uid}/murais/${activeMuralId}/quadros`);
    const existingQuadrosSnapshot = await getDocs(quadrosCollectionRef);
    const newOrderIndex = existingQuadrosSnapshot.size;

    await addDoc(quadrosCollectionRef, {
        name,
        muralId: activeMuralId,
        orderIndex: newOrderIndex
    });
  }, [db, currentUser, activeMuralId]);

  const addTask = useCallback(async (columnId: string, taskTitle: string) => {
    if (!db || !currentUser || !activeMuralId) throw new Error("Utilizador ou mural não está ativo");
    if(!taskTitle) throw new Error("Título da tarefa não pode ser vazio.");

    const tasksInColumnQuery = query(collection(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas`), where('boardId', '==', columnId));
    const tasksInColumnSnapshot = await getDocs(tasksInColumnQuery);
    const newOrderIndex = tasksInColumnSnapshot.size;
    
    await addDoc(collection(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas`), {
        title: taskTitle,
        description: '',
        boardId: columnId,
        muralId: activeMuralId,
        orderIndex: newOrderIndex,
        assignedTo: currentUser.displayName,
        status: 'todo',
        dueDate: null,
        createdAt: serverTimestamp(),
    });
  }, [db, currentUser, activeMuralId]);

  const updateTask = useCallback(async (taskId: string, updates: Partial<Task>) => {
      if (!db || !currentUser || !activeMuralId) throw new Error("Utilizador ou mural não está ativo");
      const taskRef = doc(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas/${taskId}`);
      
      const finalUpdates: any = { ...updates };
      if (updates.dueDate && updates.dueDate instanceof Date) {
          finalUpdates.dueDate = Timestamp.fromDate(updates.dueDate);
      } else if (updates.dueDate === undefined) {
          finalUpdates.dueDate = null;
      }
      
      await updateDoc(taskRef, finalUpdates);
  }, [db, currentUser, activeMuralId]);

  const deleteTask = useCallback(async (taskId: string) => {
    if (!db || !currentUser || !activeMuralId) throw new Error("Ação não permitida.");
    
    const taskRef = doc(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas/${taskId}`);
    await deleteDoc(taskRef);

  }, [db, currentUser, activeMuralId]);
  
   const updateTaskStatus = useCallback(async (taskId: string, currentStatus: Task['status']) => {
        if (!db || !currentUser || !activeMuralId) throw new Error("Utilizador ou mural não ativo.");
        
        const nextStatus: Record<Task['status'], Task['status']> = {
            'todo': 'in-progress',
            'in-progress': 'done',
            'done': 'todo',
        };
        
        const newStatus = nextStatus[currentStatus];
        const taskRef = doc(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas`, taskId);
        await updateDoc(taskRef, { status: newStatus });
    }, [db, currentUser, activeMuralId]);

  const onDragEnd: OnDragEndResponder = useCallback(async (result: any) => {
    const { destination, source, type, draggableId } = result;
    if (!destination || !activeMuralId || !db || !currentUser) return;

    if (type === 'COLUMN') {
        const orderedColumnIds = Object.values(columns)
            .sort((a, b) => a.orderIndex - b.orderIndex)
            .map(c => c.id);
        
        const [moved] = orderedColumnIds.splice(source.index, 1);
        orderedColumnIds.splice(destination.index, 0, moved);

        const batch = writeBatch(db);
        orderedColumnIds.forEach((colId, index) => {
            const colRef = doc(db, `users/${currentUser.uid}/murais/${activeMuralId}/quadros/${colId}`);
            batch.update(colRef, { orderIndex: index });
        });
        await batch.commit();
    }

    if (type === 'TASK') {
        if (source.droppableId === destination.droppableId && source.index === destination.index) {
            return;
        }

        await runTransaction(db, async (transaction) => {
            const tasksRef = collection(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas`);
            
            // Re-fetch tasks inside transaction to avoid stale data
            const tasksSnapshot = await getDocs(query(tasksRef, where('muralId', '==', activeMuralId)));
            const allTasks = tasksSnapshot.docs.map(d => ({id: d.id, ...d.data()} as Task));
            
            const sourceColId = source.droppableId;
            const destColId = destination.droppableId;

            if (sourceColId === destColId) {
                // Reordering within the same column
                const columnTasks = allTasks
                    .filter(t => t.boardId === sourceColId)
                    .sort((a, b) => a.orderIndex - b.orderIndex);

                const [movedTask] = columnTasks.splice(source.index, 1);
                columnTasks.splice(destination.index, 0, movedTask);

                columnTasks.forEach((task, index) => {
                    const taskRef = doc(tasksRef, task.id);
                    transaction.update(taskRef, { orderIndex: index });
                });
            } else {
                // Moving between columns
                // 1. Update the moved task's boardId
                const movedTaskRef = doc(tasksRef, draggableId);
                transaction.update(movedTaskRef, { boardId: destColId });
                
                // 2. Reorder source column
                const sourceColumnTasks = allTasks
                    .filter(t => t.boardId === sourceColId && t.id !== draggableId)
                    .sort((a, b) => a.orderIndex - b.orderIndex);

                sourceColumnTasks.forEach((task, index) => {
                    const taskRef = doc(tasksRef, task.id);
                    transaction.update(taskRef, { orderIndex: index });
                });
                
                // 3. Reorder destination column
                const destColumnTasks = allTasks
                    .filter(t => t.boardId === destColId)
                    .sort((a, b) => a.orderIndex - b.orderIndex);
                
                // Find the task that was moved
                const movedTask = allTasks.find(t => t.id === draggableId);
                if (movedTask) {
                    destColumnTasks.splice(destination.index, 0, { ...movedTask, boardId: destColId });
                }

                destColumnTasks.forEach((task, index) => {
                    const taskRef = doc(tasksRef, task.id);
                    transaction.update(taskRef, { orderIndex: index });
                });
            }
        });
    }
  }, [activeMuralId, db, currentUser, columns]);

  return {
    murais,
    columns,
    tasks,
    isLoadingMurais,
    isLoadingMuralContent,
    createMural,
    createQuadro,
    addTask,
    updateTask,
    deleteTask,
    updateTaskStatus,
    onDragEnd,
  };
}
