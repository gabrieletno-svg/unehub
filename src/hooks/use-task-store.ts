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

const seedDemoData = async (db: any, userId: string) => {
  const boardId = 'default';
  const boardRef = doc(db, 'boards', boardId);
  const boardSnap = await getDoc(boardRef);

  if (boardSnap.exists()) {
    console.log("Demo board already exists.");
    return;
  }
  
  console.log("Seeding demo data...");

  const batch = writeBatch(db);

  // 1. Create Board
  const boardData = {
    title: "Projeto Alpha (Exemplo)",
    creatorId: userId,
    createdAt: serverTimestamp()
  };
  batch.set(boardRef, boardData);

  // 2. Create Columns
  const columnsData = [
    { id: 'todo', title: 'A Fazer', order: 0, taskIds: [] as string[] },
    { id: 'in-progress', title: 'Em Progresso', order: 1, taskIds: [] as string[] },
    { id: 'done', title: 'Concluído', order: 2, taskIds: [] as string[] },
  ];

  columnsData.forEach(col => {
    const colRef = doc(db, 'columns', col.id);
    batch.set(colRef, { ...col, boardId });
  });

  // 3. Create Tasks
  const tasksData = [
      { columnId: 'todo', title: 'Desenvolver a página de login e autenticação', assignee: 'User' },
      { columnId: 'todo', title: 'Criar o design inicial do dashboard principal', assignee: 'User' },
      { columnId: 'todo', title: 'Configurar a estrutura da base de dados no Firestore' },
      { columnId: 'in-progress', title: 'Implementar a funcionalidade de chat em tempo real', assignee: 'User' },
      { columnId: 'in-progress', title: 'Desenvolver a API para o LiveKit' },
      { columnId: 'done', title: 'Definir a identidade visual e o tema da aplicação' },
  ];

  const userDisplayName = "User";

  tasksData.forEach((task, index) => {
    const taskRef = doc(collection(db, 'tasks'));
    const taskPayload: Omit<Task, 'id'> = {
      boardId,
      columnId: task.columnId as ColumnId,
      title: task.title,
      order: index,
      createdAt: serverTimestamp() as any,
      uid: userId,
      assignee: task.assignee === 'User' ? userDisplayName : undefined
    };
    batch.set(taskRef, taskPayload);
    const columnIndex = columnsData.findIndex(c => c.id === task.columnId);
    if (columnIndex !== -1) {
        columnsData[columnIndex].taskIds.push(taskRef.id);
    }
  });

  // 4. Update columns with taskIds and board with columnOrder
  const columnOrder: string[] = [];
  columnsData.forEach(col => {
      columnOrder.push(col.id);
      const colRef = doc(db, 'columns', col.id);
      batch.update(colRef, { taskIds: col.taskIds });
  });
  batch.update(boardRef, { columnOrder });

  await batch.commit();
  console.log("Demo data seeded successfully.");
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

    let unsubscribes: (() => void)[] = [];

    const setupListeners = () => {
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
    }

    const initialize = async () => {
      try {
        await seedDemoData(db, currentUser.uid);
        setupListeners();
      } catch (err) {
        console.error("Failed to seed data, probably offline. Setting up listeners anyway.", err);
        // Setup listeners even if seeding fails, as onSnapshot is resilient to offline mode.
        setupListeners();
      }
    };
    
    initialize();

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
          { id: 'todo', title: 'A fazer', order: 0 },
          { id: 'in-progress', title: 'Em progresso', order: 1 },
          { id: 'done', title: 'Concluído', order: 2 },
      ];
      
      const columnIds: string[] = [];
      defaultColumns.forEach(col => {
          const newColRef = doc(db, 'columns', col.id);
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
