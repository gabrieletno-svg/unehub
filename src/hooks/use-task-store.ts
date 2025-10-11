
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
import { useFirebase } from '@/firebase';
import type { Task, Column, Board, ColumnId, BoardVisibility } from '@/lib/types';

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
  createQuadro: (title: string, visibility: BoardVisibility) => Promise<void>;
  updateTaskStatus: (taskId: string, currentStatus: Task['status']) => Promise<void>;
  addColumn: (title: string) => Promise<void>;
};

// Declaração explícita do tipo para serverTimestamp, se necessário.
declare module 'firebase/firestore' {
    function serverTimestamp(): FieldValue;
}

export function useTaskStore(quadroId: string): TaskStore {
  const { firestore: db, user: currentUser, isAuthReady } = useFirebase();
  const [quadro, setQuadro] = useState<Board | null>(null);
  const [columns, setColumns] = useState<Column[]>([]);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // Bloqueia a execução se o Firebase não estiver pronto ou não houver utilizador
    if (!isAuthReady || !db || !currentUser || !quadroId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const unsubscribes: (() => void)[] = [];

    const initializeBoard = async () => {
        try {
            const quadroRef = doc(db, 'boards', quadroId);
            const quadroSnap = await getDoc(quadroRef);

            if (!quadroSnap.exists()) {
                setQuadro(null);
                setColumns([]);
                setTasks({});
                setIsLoading(false);
                return; // Stop if board doesn't exist
            }
            
            // Setup listeners only after confirming board exists
            const boardData = { id: quadroSnap.id, ...quadroSnap.data() } as Board
            setQuadro(boardData);

            const columnsQuery = query(collection(db, 'columns'), where('boardId', '==', quadroId), orderBy('order'));
            unsubscribes.push(onSnapshot(columnsQuery, (snapshot) => {
                const cols = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Column));
                setColumns(cols);
            }, (err) => { console.error("Columns listener error:",err); setError(err); }));

            const tasksQuery = query(collection(db, 'tasks'), where('boardId', '==', quadroId));
            unsubscribes.push(onSnapshot(tasksQuery, (snapshot) => {
                const newTasks = snapshot.docs.reduce((acc, doc) => {
                    acc[doc.id] = { id: doc.id, ...doc.data() } as Task;
                    return acc;
                }, {} as Record<string, Task>);
                setTasks(newTasks);
            }, (err) => { console.error("Tasks listener error:",err); setError(err); }));

        } catch (e) {
            console.error("Initialization failed: ", e);
            setError(e as Error);
        } finally {
            setIsLoading(false);
        }
    };

    initializeBoard();

    return () => unsubscribes.forEach(unsub => unsub());
  }, [quadroId, db, currentUser, isAuthReady]);

  const addColumn = async (title: string) => {
    if (!db || !quadro) return;

    await runTransaction(db, async (transaction) => {
      const quadroRef = doc(db, 'boards', quadro.id);
      const quadroDoc = await transaction.get(quadroRef);
      if (!quadroDoc.exists()) {
        throw "Quadro não encontrado!";
      }
      const currentQuadroData = quadroDoc.data() as Board;

      const newColumnRef = doc(collection(db, 'columns'));
      const newColumn = {
        id: newColumnRef.id,
        boardId: quadro.id,
        title,
        taskIds: [],
        order: currentQuadroData.columnOrder.length,
      };

      transaction.set(newColumnRef, newColumn);

      const newColumnOrder = [...currentQuadroData.columnOrder, newColumnRef.id];
      transaction.update(quadroRef, { columnOrder: newColumnOrder });
    });
  };

  const addTask = async (columnIdOrName: ColumnId, title: string) => {
    if (!db || !currentUser || !quadro) return;
    
    let column = columns.find(c => c.id === columnIdOrName || c.title === columnIdOrName);

    // If no column exists, create a default "A Fazer" column
    if (!column && columns.length === 0) {
        await addColumn('A Fazer');
        // This is tricky because addColumn is async and state updates aren't immediate.
        // For a better UX, we can proceed assuming it will be created.
        // The logic will re-run on next state update anyway.
        // A more robust solution might involve waiting for the column to be created.
        columnIdOrName = 'A Fazer';
    }
    
    // Re-fetch columns to find the newly created one if necessary
    const freshColumns = (await getDoc(doc(db, 'boards', quadro.id))).data()?.columnOrder.map((id:string) => columns.find(c => c.id === id)).filter(Boolean) as Column[] || columns;
    column = freshColumns.find(c => c.id === columnIdOrName || c.title === columnIdOrName);
    const finalColumn = columns.find(c => c.id === columnIdOrName || c.title === columnIdOrName);
    
    if (!finalColumn) {
        const firstColumn = columns.sort((a,b) => a.order - b.order)[0];
        if(!firstColumn) {
            console.error("No columns available to add task to.");
            return;
        }
        columnIdOrName = firstColumn.id;
    }


    await runTransaction(db, async (transaction) => {
        let targetColumn = columns.find(c => c.id === columnIdOrName || c.title === columnIdOrName);

        if (!targetColumn) {
            // If the column still doesn't exist, it means we need to create it.
            // This happens when adding the very first task to an empty board.
            const newColumnRef = doc(collection(db, 'columns'));
            const quadroRef = doc(db, 'boards', quadro.id);
            const quadroDoc = await transaction.get(quadroRef);
            const quadroData = quadroDoc.data() as Board;

            const newColumnData = {
                id: newColumnRef.id,
                boardId: quadro.id,
                title: "A Fazer",
                taskIds: [],
                order: 0,
            };
            transaction.set(newColumnRef, newColumnData);
            transaction.update(quadroRef, { columnOrder: [newColumnRef.id] });
            
            // We'll use this newly created column data for the task.
            targetColumn = newColumnData;
        }

        const newTaskRef = doc(collection(db, 'tasks'));
        const newTask: Omit<Task, 'id'> = {
            boardId: quadro.id,
            columnId: targetColumn.id,
            title,
            order: targetColumn.taskIds.length,
            createdAt: serverTimestamp() as any,
            uid: currentUser.uid,
            status: 'todo',
            assignee: null,
        };
        transaction.set(newTaskRef, newTask);

        const columnRef = doc(db, 'columns', targetColumn.id);
        const newTasksIds = [...targetColumn.taskIds, newTaskRef.id];
        transaction.update(columnRef, { taskIds: newTasksIds });
    });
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

  const createQuadro = async (title: string, visibility: BoardVisibility) => {
      if (!db || !currentUser) return;
      
      await runTransaction(db, async (transaction) => {
        const newQuadroRef = doc(db, 'boards', 'default');
        
        const docSnap = await transaction.get(newQuadroRef);
        if (docSnap.exists()) {
            throw new Error("Um quadro com o ID 'default' já existe.");
        }

        const newQuadroData: Omit<Board, 'id'> = {
            title,
            creatorId: currentUser.uid,
            createdAt: serverTimestamp() as any,
            columnOrder: [],
            visibility,
        };
        transaction.set(newQuadroRef, newQuadroData);
      });
  }

  return { quadro, columns, tasks, isLoading, error, addTask, updateTask, deleteTask, moveTask, createQuadro, updateTaskStatus, addColumn };
}
