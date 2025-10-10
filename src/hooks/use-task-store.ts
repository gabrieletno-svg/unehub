
'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  writeBatch,
  serverTimestamp,
  addDoc,
  deleteDoc,
  updateDoc,
  getDoc,
  runTransaction,
  FieldValue,
} from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import type { Task, Column, Board, ColumnId } from '@/lib/types';

type TaskStore = {
  quadro: Board | null;
  columns: Column[];
  tasks: Record<string, Task>;
  isLoading: boolean;
  error: Error | null;
  addTask: (columnId: ColumnId, title: string) => Promise<void>;
  updateTask: (taskId: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (taskId: string, columnId: ColumnId) => Promise<void>;
  moveTask: (
    draggableId: string,
    source: { droppableId: ColumnId; index: number },
    destination: { droppableId: ColumnId; index: number }
  ) => Promise<void>;
  createQuadro: (title: string) => Promise<void>;
  updateTaskStatus: (taskId: string, currentStatus: Task['status']) => Promise<void>;
  addColumn: (title: string) => Promise<void>;
};

// Declaração explícita do tipo para serverTimestamp, se necessário.
declare module 'firebase/firestore' {
    function serverTimestamp(): FieldValue;
}

export function useTaskStore(quadroId: string): TaskStore {
  const { db, currentUser } = useAuth();
  const [quadro, setQuadro] = useState<Board | null>(null);
  const [columns, setColumns] = useState<Column[]>([]);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!db || !currentUser || !quadroId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const unsubscribes: (() => void)[] = [];

    const initializeBoard = async () => {
        try {
            const quadroQuery = doc(db, 'boards', quadroId);
            unsubscribes.push(onSnapshot(quadroQuery, 
                (doc) => {
                    if (doc.exists()) {
                        setQuadro({ id: doc.id, ...doc.data() } as Board);
                    } else {
                        setQuadro(null);
                    }
                     // Move tasks listener setup here to ensure it runs after board is known
                    const tasksQuery = query(collection(db, 'tasks'), where('boardId', '==', quadroId));
                    const tasksUnsub = onSnapshot(tasksQuery, (snapshot) => {
                        const newTasks = snapshot.docs.reduce((acc, doc) => {
                            acc[doc.id] = { id: doc.id, ...doc.data() } as Task;
                            return acc;
                        }, {} as Record<string, Task>);
                        setTasks(newTasks);
                        setIsLoading(false); // Loading is false after tasks are loaded
                    }, (err) => { console.error("Tasks listener error:",err); setError(err); setIsLoading(false); });
                    unsubscribes.push(tasksUnsub);
                },
                (err) => { console.error("Board listener error:",err); setError(err); setIsLoading(false); }
            ));

            const columnsQuery = query(collection(db, 'columns'), where('boardId', '==', quadroId), orderBy('order'));
            unsubscribes.push(onSnapshot(columnsQuery, (snapshot) => {
                const cols = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Column));
                setColumns(cols);
            }, (err) => { console.error("Columns listener error:",err); setError(err); }));
        
        } catch (e) {
            console.error("Initialization failed: ", e);
            setError(e as Error);
            setIsLoading(false);
        }
    };

    initializeBoard();

    return () => unsubscribes.forEach(unsub => unsub());
  }, [quadroId, db, currentUser]);

  const addTask = async (columnId: ColumnId, title: string) => {
    if (!db || !currentUser || !quadro) return;
    const column = columns.find(c => c.id === columnId);
    if (!column) return;

    const batch = writeBatch(db);

    const newTaskRef = doc(collection(db, 'tasks'));
    const newTask: Omit<Task, 'id'> = {
      boardId: quadro.id,
      columnId,
      title,
      order: column.taskIds.length,
      createdAt: serverTimestamp() as any,
      uid: currentUser.uid,
      status: 'todo',
      assignee: null,
    };
    batch.set(newTaskRef, newTask);

    const columnRef = doc(db, 'columns', columnId);
    batch.update(columnRef, {
      taskIds: [...column.taskIds, newTaskRef.id]
    });

    await batch.commit();
  };
  
  const updateTask = async (taskId: string, updates: Partial<Task>) => {
    if (!db) return;
    const taskRef = doc(db, 'tasks', taskId);
    await updateDoc(taskRef, {...updates, lastModified: serverTimestamp()});
  }
  
  const updateTaskStatus = async (taskId: string, currentStatus: Task['status']) => {
    if (!db) return;
    const newStatus = currentStatus === 'done' ? 'in-progress' : 'done';
    const taskRef = doc(db, 'tasks', taskId);
    await updateDoc(taskRef, { status: newStatus, lastModified: serverTimestamp()});
  }

  const deleteTask = async (taskId: string, columnId: ColumnId) => {
    if (!db) return;
    const column = columns.find(c => c.id === columnId);
    if (!column) return;

    const batch = writeBatch(db);

    const taskRef = doc(db, 'tasks', taskId);
    batch.delete(taskRef);

    const columnRef = doc(db, 'columns', columnId);
    batch.update(columnRef, {
      taskIds: column.taskIds.filter(id => id !== taskId)
    });

    await batch.commit();
  };

  const moveTask = async (
    draggableId: string,
    source: { droppableId: ColumnId; index: number },
    destination: { droppableId: ColumnId; index: number }
  ) => {
    if (!db) return;

    if (source.droppableId === destination.droppableId) {
      const column = columns.find(c => c.id === source.droppableId);
      if (!column) return;

      const newTaskIds = Array.from(column.taskIds);
      const [movedTask] = newTaskIds.splice(source.index, 1);
      newTaskIds.splice(destination.index, 0, movedTask);

      const columnRef = doc(db, 'columns', column.id);
      await updateDoc(columnRef, { taskIds: newTaskIds });

    } else {
      const startColumn = columns.find(c => c.id === source.droppableId);
      const endColumn = columns.find(c => c.id === destination.droppableId);
      if (!startColumn || !endColumn) return;

      const batch = writeBatch(db);

      const startTaskIds = Array.from(startColumn.taskIds);
      startTaskIds.splice(source.index, 1);
      const startColumnRef = doc(db, 'columns', startColumn.id);
      batch.update(startColumnRef, { taskIds: startTaskIds });

      const endTaskIds = Array.from(endColumn.taskIds);
      endTaskIds.splice(destination.index, 0, draggableId);
      const endColumnRef = doc(db, 'columns', endColumn.id);
      batch.update(endColumnRef, { taskIds: endTaskIds });
      
      const taskRef = doc(db, 'tasks', draggableId);
      batch.update(taskRef, { columnId: destination.droppableId });

      await batch.commit();
    }
  };

  const createQuadro = async (title: string) => {
      if (!db || !currentUser) return;
      
      const batch = writeBatch(db);
      
      // Use 'default' as the fixed ID for the first quadro for simplicity
      const newQuadroRef = doc(db, 'boards', 'default');
      const newQuadroData = {
          id: 'default',
          title,
          creatorId: currentUser.uid,
          createdAt: serverTimestamp(),
          columnOrder: [], // Start with an empty column order
      };
      batch.set(newQuadroRef, newQuadroData);

      await batch.commit();
  }

  const addColumn = async (title: string) => {
    if (!db || !quadro) return;

    await runTransaction(db, async (transaction) => {
      const quadroRef = doc(db, 'boards', quadro.id);
      const quadroDoc = await transaction.get(quadroRef);
      if (!quadroDoc.exists()) {
        throw "Quadro não encontrado!";
      }

      const newColumnRef = doc(collection(db, 'columns'));
      const newColumn = {
        id: newColumnRef.id,
        boardId: quadro.id,
        title,
        taskIds: [],
        order: quadro.columnOrder.length,
      };

      transaction.set(newColumnRef, newColumn);

      const newColumnOrder = [...quadro.columnOrder, newColumnRef.id];
      transaction.update(quadroRef, { columnOrder: newColumnOrder });
    });
  };

  return { quadro, columns, tasks, isLoading, error, addTask, updateTask, deleteTask, moveTask, createQuadro, updateTaskStatus, addColumn };
}
