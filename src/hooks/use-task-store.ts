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
} from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import type { Tarefa as Task, Quadro as Column, Mural } from '@/lib/types';
import { type OnDragEndResponder } from 'react-beautiful-dnd';


type MuralMap = Record<string, Mural>;
type ColumnMap = Record<string, Column>;
type TaskMap = Record<string, Task>;

type TaskStoreState = {
  murais: MuralMap;
  columns: ColumnMap;
  tasks: TaskMap;
  isLoadingMurais: boolean;
  isLoadingMuralContent: boolean;
  createMural: (name: string) => Promise<string | null>;
  createQuadro: (muralId: string, name: string) => Promise<void>;
  addTask: (muralId: string, columnId: string, taskTitle: string) => Promise<void>;
  updateTask: (muralId: string, taskId: string, updates: Partial<Task>) => Promise<void>;
  updateTaskStatus: (taskId: string, currentStatus: Task['status']) => Promise<void>;
  onDragEnd: OnDragEndResponder;
};

export function useTaskStore(activeMuralId: string | null): TaskStoreState {
  const { firestore: db, user: currentUser, isAuthReady } = useFirebase();

  const [murais, setMurais] = useState<MuralMap>({});
  const [columns, setColumns] = useState<ColumnMap>({});
  const [tasks, setTasks] = useState<TaskMap>({});
  const [isLoadingMurais, setIsLoadingMurais] = useState(true);
  const [isLoadingMuralContent, setIsLoadingMuralContent] = useState(false);

  // Efeito para carregar os murais do utilizador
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
        const newMurais = snapshot.docs.reduce((acc, doc) => {
            acc[doc.id] = { id: doc.id, ...doc.data() } as Mural;
            return acc;
        }, {} as MuralMap);
        setMurais(newMurais);
        setIsLoadingMurais(false);
    }, (error) => {
        console.error("Error listening to murais:", error);
        setIsLoadingMurais(false);
    });

    return () => unsubscribe();
  }, [isAuthReady, currentUser, db]);

  // Efeito para carregar o conteúdo (quadros e tarefas) do mural ativo
  useEffect(() => {
    // Só executa se houver um mural ativo e o Firebase estiver pronto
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
      // Considera o carregamento concluído quando ambos os listeners retornam
      if(isLoadingMuralContent) setIsLoadingMuralContent(false);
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
      if(isLoadingMuralContent) setIsLoadingMuralContent(false);
    }, (error) => {
        console.error(`Error listening to tasks for mural ${activeMuralId}:`, error);
        setIsLoadingMuralContent(false);
    });

    return () => {
      unsubCols();
      unsubTasks();
    };
  }, [db, currentUser, activeMuralId]);

  const createMural = useCallback(async (name: string): Promise<string | null> => {
    if (!db || !currentUser) throw new Error("Utilizador não autenticado");
    
    const muralCollection = collection(db, `users/${currentUser.uid}/murais`);
    const newMuralDocRef = await addDoc(muralCollection, {
        name,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp()
    });

    const batch = writeBatch(db);
    const defaultColumns = ["A Fazer", "Em Andamento", "Concluído"];
    defaultColumns.forEach((colName, index) => {
        const colRef = doc(collection(db, `users/${currentUser.uid}/murais/${newMuralDocRef.id}/quadros`));
        batch.set(colRef, {
            name: colName,
            muralId: newMuralDocRef.id,
            orderIndex: index
        });
    });
    await batch.commit();
    return newMuralDocRef.id;
  }, [db, currentUser]);
  
  const createQuadro = async (muralId: string, name: string) => {
    if (!db || !currentUser) throw new Error("Utilizador não autenticado");
    
    const quadrosCollection = collection(db, `users/${currentUser.uid}/murais/${muralId}/quadros`);
    const existingQuadrosSnapshot = await getDocs(quadrosCollection);
    const newOrderIndex = existingQuadrosSnapshot.size;

    await addDoc(quadrosCollection, {
        name,
        muralId,
        orderIndex: newOrderIndex
    });
  };

  const addTask = async (muralId: string, columnId: string, taskTitle: string) => {
    if (!db || !currentUser) throw new Error("Utilizador não autenticado");

    const tasksInColumn = Object.values(tasks).filter(t => t.boardId === columnId);
    const newOrderIndex = tasksInColumn.length;
    
    await addDoc(collection(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`), {
        title: taskTitle,
        description: '',
        boardId: columnId,
        muralId: muralId,
        orderIndex: newOrderIndex,
        assignedTo: currentUser.displayName,
        status: 'todo',
        dueDate: null,
        createdAt: serverTimestamp(),
    });
  };

  const updateTask = async (muralId: string, taskId: string, updates: Partial<Task>) => {
      if (!db || !currentUser) throw new Error("Utilizador não autenticado");
      const taskRef = doc(db, `users/${currentUser.uid}/murais/${muralId}/tarefas/${taskId}`);
      
      // Converte Date para Timestamp do Firestore se necessário
      const finalUpdates = { ...updates };
      if (updates.dueDate) {
          finalUpdates.dueDate = Timestamp.fromDate(updates.dueDate as unknown as Date);
      }
      
      await updateDoc(taskRef, finalUpdates);
  };
  
   const updateTaskStatus = async (taskId: string, currentStatus: Task['status']) => {
        if (!db || !currentUser || !activeMuralId) throw new Error("Utilizador não autenticado ou mural não ativo.");
        
        const nextStatus: Record<Task['status'], Task['status']> = {
            'todo': 'in-progress',
            'in-progress': 'done',
            'done': 'todo',
        };
        
        const newStatus = nextStatus[currentStatus];
        const taskRef = doc(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas`, taskId);
        await updateDoc(taskRef, { status: newStatus });
    };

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
            const allTasks = Object.values(tasks);
            const sourceColId = source.droppableId;
            const destColId = destination.droppableId;
            const movedTaskId = draggableId;
            const newIndex = destination.index;
            const tasksRef = collection(db, `users/${currentUser.uid}/murais/${activeMuralId}/tarefas`);

            if (sourceColId === destColId) {
                const columnTasks = allTasks
                    .filter(t => t.boardId === sourceColId)
                    .sort((a, b) => a.orderIndex - b.orderIndex);

                const [movedTask] = columnTasks.splice(source.index, 1);
                columnTasks.splice(newIndex, 0, movedTask);

                columnTasks.forEach((task, index) => {
                    if (task.orderIndex !== index) {
                        const taskRef = doc(tasksRef, task.id);
                        transaction.update(taskRef, { orderIndex: index });
                    }
                });
            } else {
                const sourceColTasks = allTasks
                    .filter(t => t.boardId === sourceColId)
                    .sort((a, b) => a.orderIndex - b.orderIndex);
                const destColTasks = allTasks
                    .filter(t => t.boardId === destColId)
                    .sort((a, b) => a.orderIndex - b.orderIndex);

                const [movedTask] = sourceColTasks.splice(source.index, 1);
                destColTasks.splice(newIndex, 0, movedTask);

                const movedTaskRef = doc(tasksRef, movedTaskId);
                transaction.update(movedTaskRef, { boardId: destColId });
                
                sourceColTasks.forEach((task, index) => {
                    if (task.orderIndex !== index) {
                        const taskRef = doc(tasksRef, task.id);
                        transaction.update(taskRef, { orderIndex: index });
                    }
                });

                destColTasks.forEach((task, index) => {
                    const taskRef = doc(tasksRef, task.id);
                    transaction.update(taskRef, { orderIndex: index });
                });
            }
        });
    }
  }, [activeMuralId, db, currentUser, columns, tasks]);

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
    updateTaskStatus,
    onDragEnd,
  };
}
