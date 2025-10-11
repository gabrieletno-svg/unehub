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
} from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import type { Tarefa as Task, Quadro as Column, Mural } from '@/lib/types';

// Redefining local types for clarity within this hook
type MuralMap = Record<string, Mural>;
type ColumnMap = Record<string, Column>;
type TaskMap = Record<string, Task>;

type TaskStoreState = {
  // State
  murais: MuralMap;
  columns: ColumnMap;
  tasks: TaskMap;
  // Loaders
  isLoading: boolean;
  // Actions
  createMural: (name: string) => Promise<string>;
  createQuadro: (muralId: string, name: string) => Promise<void>;
  addTask: (muralId: string, columnId: string, taskTitle: string) => Promise<void>;
  updateTask: (muralId: string, taskId: string, updates: Partial<Task>) => Promise<void>;
  handleColumnDragDrop: (muralId: string, orderedColumnIds: string[]) => Promise<void>;
  handleTaskDragDrop: (
    muralId: string,
    taskId: string,
    sourceColId: string,
    destColId: string,
    newIndex: number
  ) => Promise<void>;
};

export function useTaskStore(activeMuralId: string | null): TaskStoreState {
  const { firestore: db, user: currentUser, isAuthReady } = useFirebase();

  // State
  const [murais, setMurais] = useState<MuralMap>({});
  const [columns, setColumns] = useState<ColumnMap>({});
  const [tasks, setTasks] = useState<TaskMap>({});
  
  // Loading states
  const [isLoading, setIsLoading] = useState(true);

  // Listener for the user's top-level murais
  useEffect(() => {
    if (!isAuthReady || !db || !currentUser) {
      if (isAuthReady) {
          setIsLoading(false);
      }
      return;
    }

    setIsLoading(true);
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
        setIsLoading(false);
    }, (error) => {
        console.error("Error listening to murais:", error);
        setIsLoading(false);
    });

    return () => unsubscribe();
  }, [isAuthReady, currentUser, db]);

  // Listener for a SPECIFIC mural's content (columns and tasks)
  useEffect(() => {
    if (!activeMuralId || !db || !currentUser) {
      setColumns({});
      setTasks({});
      return;
    }

    setIsLoading(true);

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
      setIsLoading(false); // Set loading to false once columns are loaded
    }, (error) => {
        console.error(`Error listening to columns for mural ${activeMuralId}:`, error);
        setIsLoading(false);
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

  // --- Business Logic ---

  const createMural = async (name: string): Promise<string> => {
    if (!db || !currentUser) throw new Error("User not authenticated");
    const muralCollection = collection(db, `users/${currentUser.uid}/murais`);
    const newMuralDocRef = await addDoc(muralCollection, {
        name,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp()
    });

    // Atomically create default columns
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
  };
  
  const createQuadro = async (muralId: string, name: string) => {
    if (!db || !currentUser) throw new Error("User not authenticated");
    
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
    if (!db || !currentUser) throw new Error("User not authenticated");

    const tasksInColumn = Object.values(tasks).filter(t => t.boardId === columnId);
    const newOrderIndex = tasksInColumn.length;
    
    const tasksCollection = collection(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`);

    await addDoc(tasksCollection, {
        title: taskTitle,
        description: '',
        boardId: columnId,
        muralId: muralId,
        orderIndex: newOrderIndex,
        assignedTo: null,
        status: 'todo',
        dueDate: null,
        createdAt: serverTimestamp(),
    });
  };

  const updateTask = async (muralId: string, taskId: string, updates: Partial<Task>) => {
      if (!db || !currentUser) throw new Error("User not authenticated");
      const taskRef = doc(db, `users/${currentUser.uid}/murais/${muralId}/tarefas/${taskId}`);
      await updateDoc(taskRef, updates);
  };
  
  const handleColumnDragDrop = async (muralId: string, orderedColumnIds: string[]) => {
      if (!db || !currentUser) throw new Error("User not authenticated");
      const batch = writeBatch(db);
      orderedColumnIds.forEach((colId, index) => {
          const colRef = doc(db, `users/${currentUser.uid}/murais/${muralId}/quadros/${colId}`);
          batch.update(colRef, { orderIndex: index });
      });
      await batch.commit();
  };

  const handleTaskDragDrop = async (muralId: string, taskId: string, sourceColId: string, destColId: string, newIndex: number) => {
    if (!db || !currentUser) throw new Error("User not authenticated");

    const allTasks = Object.values(tasks);
    
    // Optimistic update
    const sourceColTasks = allTasks.filter(t => t.boardId === sourceColId).sort((a,b) => a.orderIndex - b.orderIndex);
    const destColTasks = (sourceColId === destColId) ? sourceColTasks : allTasks.filter(t => t.boardId === destColId).sort((a,b) => a.orderIndex - b.orderIndex);
    const movedTask = allTasks.find(t => t.id === taskId);
    if (!movedTask) return;

    // Remove from source
    const [taskToMove] = sourceColTasks.splice(movedTask.orderIndex, 1);
    taskToMove.boardId = destColId;

    // Add to destination
    destColTasks.splice(newIndex, 0, taskToMove);

    try {
        await runTransaction(db, async (transaction) => {
            const taskRef = doc(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`, taskId);
            transaction.update(taskRef, { boardId: destColId, orderIndex: newIndex });

            if (sourceColId === destColId) {
                // Same column
                destColTasks.forEach((task, index) => {
                    if(task.orderIndex !== index) {
                        const tRef = doc(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`, task.id);
                        transaction.update(tRef, { orderIndex: index });
                    }
                });
            } else {
                // Different columns
                // Re-index source
                sourceColTasks.forEach((task, index) => {
                    if (task.orderIndex !== index) {
                        const tRef = doc(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`, task.id);
                        transaction.update(tRef, { orderIndex: index });
                    }
                });
                // Re-index destination
                destColTasks.forEach((task, index) => {
                     if (task.id === taskId) {
                        // This is the moved task, already updated
                     } else if (task.orderIndex !== index) {
                        const tRef = doc(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`, task.id);
                        transaction.update(tRef, { orderIndex: index });
                     }
                });
            }
        });
    } catch(e) {
        console.error("Transaction failed:", e);
        // Here you would revert the optimistic update
    }
  };

  return {
    murais,
    columns,
    tasks,
    isLoading,
    createMural,
    createQuadro,
    addTask,
    updateTask,
    handleColumnDragDrop,
    handleTaskDragDrop,
  };
}
