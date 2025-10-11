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
  addDoc,
  deleteDoc,
  updateDoc,
  runTransaction,
  setDoc,
  serverTimestamp,
  getDocs,
  limit,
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

export function useTaskStore(): TaskStore {
  const { firestore: db, user: currentUser, isAuthReady } = useFirebase();
  const [boardId, setBoardId] = useState<string | null>(null);
  const [quadro, setQuadro] = useState<Board | null>(null);
  const [columns, setColumns] = useState<Column[]>([]);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!isAuthReady || !db || !currentUser) {
      if (isAuthReady) {
          setIsLoading(false);
      }
      return;
    }

    const findLatestBoard = async () => {
        const boardsQuery = query(
          collection(db, 'boards'),
          where('creatorId', '==', currentUser.uid),
          orderBy('createdAt', 'desc'),
          limit(1)
        );
        const querySnapshot = await getDocs(boardsQuery);
        if (!querySnapshot.empty) {
          setBoardId(querySnapshot.docs[0].id);
        } else {
          // No boards found for user, stop loading
          setQuadro(null);
          setColumns([]);
          setTasks({});
          setIsLoading(false);
        }
    }
    
    // Only find board if no ID is set
    if (boardId === null) {
        setIsLoading(true);
        findLatestBoard();
    }

  }, [isAuthReady, currentUser, db, boardId]);


   useEffect(() => {
    if (!db || !boardId) {
      return;
    }

    setIsLoading(true);
    const unsubscribes: (() => void)[] = [];

    const quadroRef = doc(db, 'boards', boardId);
    unsubscribes.push(onSnapshot(quadroRef, (quadroSnap) => {
        if (quadroSnap.exists()) {
            setQuadro({ id: quadroSnap.id, ...quadroSnap.data() } as Board);
        } else {
            setQuadro(null);
            setBoardId(null); // Board was deleted, reset to find another one
        }
        setIsLoading(false);
    }, err => { 
        console.error("Board listener error:", err); 
        setError(err); 
        setIsLoading(false); 
    }));
    
    const columnsQuery = query(collection(db, 'columns'), where('boardId', '==', boardId), orderBy('order'));
    unsubscribes.push(onSnapshot(columnsQuery, (snapshot) => {
        const cols = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Column));
        setColumns(cols);
    }, (err) => { console.error("Columns listener error:",err); setError(err); }));

    const tasksQuery = query(collection(db, 'tasks'), where('boardId', '==', boardId));
    unsubscribes.push(onSnapshot(tasksQuery, (snapshot) => {
        const newTasks = snapshot.docs.reduce((acc, doc) => {
            acc[doc.id] = { id: doc.id, ...doc.data() } as Task;
            return acc;
        }, {} as Record<string, Task>);
        setTasks(newTasks);
    }, (err) => { console.error("Tasks listener error:",err); setError(err); }));

    return () => unsubscribes.forEach(unsub => unsub());
  }, [db, boardId]);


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

  const addTask = async (columnId: ColumnId, title: string) => {
    if (!db || !currentUser || !quadro) return;
    
    let column = columns.find(c => c.id === columnId);
     if (!column) {
        console.error("Column not found to add task:", columnId);
        throw new Error("A coluna especificada não existe.");
    }

    await runTransaction(db, async (transaction) => {
        const newTaskRef = doc(collection(db, 'tasks'));
        const newTask: Omit<Task, 'id' | 'createdAt'> & { createdAt: any } = {
            boardId: quadro.id,
            columnId: column!.id,
            title,
            order: column!.taskIds.length,
            createdAt: serverTimestamp(),
            uid: currentUser.uid,
            status: 'todo',
            assignee: null,
        };
        transaction.set(newTaskRef, newTask);

        const columnRef = doc(db, 'columns', column!.id);
        const newTasksIds = [...column!.taskIds, newTaskRef.id];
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

    const batch = writeBatch(db);

    if (source.droppableId === destination.droppableId) {
      const column = columns.find(c => c.id === source.droppableId);
      if (!column) return;

      const newTaskIds = Array.from(column.taskIds);
      const [movedTask] = newTaskIds.splice(source.index, 1);
      newTaskIds.splice(destination.index, 0, movedTask);

      const columnRef = doc(db, 'columns', column.id);
      batch.update(columnRef, { taskIds: newTaskIds });

    } else {
      const startColumn = columns.find(c => c.id === source.droppableId);
      const endColumn = columns.find(c => c.id === destination.droppableId);
      if (!startColumn || !endColumn) return;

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
    }
    await batch.commit();
  };

  const createQuadro = async (title: string, visibility: BoardVisibility) => {
    if (!db || !currentUser) return;
    
    const newQuadroRef = doc(collection(db, 'boards'));
    const newQuadroData: Omit<Board, 'id' | 'createdAt'> & { createdAt: any } = {
        title,
        creatorId: currentUser.uid,
        createdAt: serverTimestamp(),
        columnOrder: [],
        visibility,
    };
    await setDoc(newQuadroRef, newQuadroData);
    
    // The useEffect will pick up the new board automatically if boardId was null
    // Or we can explicitly set it to trigger a reload.
    setBoardId(newQuadroRef.id);
  }

  return { quadro, columns, tasks, isLoading, error, addTask, updateTask, deleteTask, moveTask, createQuadro, updateTaskStatus, addColumn };
}
