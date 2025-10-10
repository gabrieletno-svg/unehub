'use client';

import { useState, useEffect } from 'react';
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
} from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import type { Task, Column, Board, ColumnId } from '@/lib/types';

type TaskStore = {
  board: Board | null;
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
  createBoard: (title: string) => Promise<void>;
};

export function useTaskStore(boardId: string): TaskStore {
  const { db, currentUser } = useAuth();
  const [board, setBoard] = useState<Board | null>(null);
  const [columns, setColumns] = useState<Column[]>([]);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!db || !currentUser || !boardId) {
      setIsLoading(false);
      return;
    }
    
    setIsLoading(true);
    const unsubscribes: (() => void)[] = [];

    // --- Subscribe to Board ---
    const boardQuery = doc(db, 'boards', boardId);
    unsubscribes.push(onSnapshot(boardQuery, 
      (doc) => setBoard({ id: doc.id, ...doc.data() } as Board),
      (err) => { console.error(err); setError(err); }
    ));

    // --- Subscribe to Columns ---
    const columnsQuery = query(collection(db, 'columns'), where('boardId', '==', boardId), orderBy('order'));
    unsubscribes.push(onSnapshot(columnsQuery, (snapshot) => {
        const cols = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Column));
        setColumns(cols);
    }, (err) => { console.error(err); setError(err); }));

    // --- Subscribe to Tasks ---
    const tasksQuery = query(collection(db, 'tasks'), where('boardId', '==', boardId));
    unsubscribes.push(onSnapshot(tasksQuery, (snapshot) => {
        const newTasks = snapshot.docs.reduce((acc, doc) => {
            acc[doc.id] = { id: doc.id, ...doc.data() } as Task;
            return acc;
        }, {} as Record<string, Task>);
        setTasks(newTasks);
        setIsLoading(false);
    }, (err) => { console.error(err); setError(err); setIsLoading(false); }));


    return () => unsubscribes.forEach(unsub => unsub());

  }, [boardId, db, currentUser]);

  const addTask = async (columnId: ColumnId, title: string) => {
    if (!db || !currentUser) return;
    const column = columns.find(c => c.id === columnId);
    if (!column) return;

    const batch = writeBatch(db);

    const newTaskRef = doc(collection(db, 'tasks'));
    const newTask: Omit<Task, 'id'> = {
      boardId,
      columnId,
      title,
      order: column.taskIds.length,
      createdAt: serverTimestamp() as any,
      uid: currentUser.uid,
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
    await updateDoc(taskRef, updates);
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

    // Moving within the same column
    if (source.droppableId === destination.droppableId) {
      const column = columns.find(c => c.id === source.droppableId);
      if (!column) return;

      const newTaskIds = Array.from(column.taskIds);
      const [movedTask] = newTaskIds.splice(source.index, 1);
      newTaskIds.splice(destination.index, 0, movedTask);

      const columnRef = doc(db, 'columns', column.id);
      await updateDoc(columnRef, { taskIds: newTaskIds });

    } else { // Moving to a different column
      const startColumn = columns.find(c => c.id === source.droppableId);
      const endColumn = columns.find(c => c.id === destination.droppableId);
      if (!startColumn || !endColumn) return;

      const batch = writeBatch(db);

      // Remove from source column
      const startTaskIds = Array.from(startColumn.taskIds);
      startTaskIds.splice(source.index, 1);
      const startColumnRef = doc(db, 'columns', startColumn.id);
      batch.update(startColumnRef, { taskIds: startTaskIds });

      // Add to destination column
      const endTaskIds = Array.from(endColumn.taskIds);
      endTaskIds.splice(destination.index, 0, draggableId);
      const endColumnRef = doc(db, 'columns', endColumn.id);
      batch.update(endColumnRef, { taskIds: endTaskIds });
      
      // Update the task's columnId field
      const taskRef = doc(db, 'tasks', draggableId);
      batch.update(taskRef, { columnId: destination.droppableId });

      await batch.commit();
    }
  };

  const createBoard = async (title: string) => {
      if (!db || !currentUser) return;
      
      const batch = writeBatch(db);

      // 1. Create the new board document
      const newBoardRef = doc(collection(db, 'boards'));
      const newBoardData = {
          title,
          creatorId: currentUser.uid,
          createdAt: serverTimestamp()
      };
      batch.set(newBoardRef, newBoardData);

      // 2. Create default columns for the new board
      const defaultColumns = [
          { title: 'A fazer', order: 0 },
          { title: 'Em progresso', order: 1 },
          { title: 'Concluído', order: 2 },
      ];
      
      const columnIds: string[] = [];
      defaultColumns.forEach(col => {
          const newColRef = doc(collection(db, 'columns'));
          const newColData = {
              boardId: newBoardRef.id,
              title: col.title,
              order: col.order,
              taskIds: []
          };
          batch.set(newColRef, newColData);
          columnIds.push(newColRef.id);
      });

      // 3. Update the board with the order of the new columns
      batch.update(newBoardRef, { columnOrder: columnIds });

      await batch.commit();
  }

  return { board, columns, tasks, isLoading, error, addTask, updateTask, deleteTask, moveTask, createBoard };
}
