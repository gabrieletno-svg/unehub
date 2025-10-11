'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  onSnapshot,
  doc,
  writeBatch,
  addDoc,
  deleteDoc,
  updateDoc,
  runTransaction,
  serverTimestamp,
  orderBy,
  where,
  getDocs,
  DocumentData,
} from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import type { Task, Quadro as Column, Mural as Board } from '@/lib/types';

// Redefining local types for clarity within this hook
type BoardMap = Record<string, Board>;
type ColumnMap = Record<string, Column>;
type TaskMap = Record<string, Task>;

type TaskStore = {
  // State
  boards: BoardMap;
  columns: ColumnMap;
  tasks: TaskMap;
  // Loaders
  isLoadingBoards: boolean;
  isLoadingMuralContent: boolean;
  // Actions
  createMural: (name: string) => Promise<string>;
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

export function useTaskStore(): TaskStore {
  const { firestore: db, user: currentUser, isAuthReady } = useFirebase();

  // State
  const [boards, setBoards] = useState<BoardMap>({});
  const [columns, setColumns] = useState<ColumnMap>({});
  const [tasks, setTasks] = useState<TaskMap>({});
  
  // Loading states
  const [isLoadingBoards, setIsLoadingBoards] = useState(true);
  const [isLoadingMuralContent, setIsLoadingMuralContent] = useState(false);

  // Listener for the user's top-level murals
  useEffect(() => {
    if (!isAuthReady || !db || !currentUser) {
      if (isAuthReady) {
          setIsLoadingBoards(false);
      }
      return;
    }

    const boardsQuery = query(
        collection(db, `users/${currentUser.uid}/murais`),
        orderBy('createdAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(boardsQuery, (snapshot) => {
        const newBoards = snapshot.docs.reduce((acc, doc) => {
            acc[doc.id] = { id: doc.id, ...doc.data() } as Board;
            return acc;
        }, {} as BoardMap);
        setBoards(newBoards);
        setIsLoadingBoards(false);
    }, (error) => {
        console.error("Error listening to boards:", error);
        setIsLoadingBoards(false);
    });

    return () => unsubscribe();
  }, [isAuthReady, currentUser, db]);

  // Listener for a SPECIFIC mural's content (columns and tasks)
  const listenToMuralContent = useCallback((muralId: string) => {
    if (!db || !currentUser) return () => {};

    setIsLoadingMuralContent(true);
    setColumns({});
    setTasks({});

    const columnsQuery = query(
      collection(db, `users/${currentUser.uid}/murais/${muralId}/quadros`),
      orderBy('orderIndex', 'asc')
    );
    const tasksQuery = query(
      collection(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`),
      orderBy('orderIndex', 'asc')
    );

    const unsubCols = onSnapshot(columnsQuery, (snapshot) => {
      const newColumns = snapshot.docs.reduce((acc, doc) => {
        acc[doc.id] = { id: doc.id, ...doc.data() } as Column;
        return acc;
      }, {} as ColumnMap);
      setColumns(newColumns);
      setIsLoadingMuralContent(false);
    }, (error) => {
        console.error(`Error listening to columns for mural ${muralId}:`, error);
        setIsLoadingMuralContent(false);
    });

    const unsubTasks = onSnapshot(tasksQuery, (snapshot) => {
      const newTasks = snapshot.docs.reduce((acc, doc) => {
        acc[doc.id] = { id: doc.id, ...doc.data() } as Task;
        return acc;
      }, {} as TaskMap);
      setTasks(newTasks);
    }, (error) => {
        console.error(`Error listening to tasks for mural ${muralId}:`, error);
    });

    return () => {
      unsubCols();
      unsubTasks();
    };
  }, [db, currentUser]);

  // --- Business Logic ---

  const createMural = async (name: string): Promise<string> => {
    if (!db || !currentUser) throw new Error("User not authenticated");
    const muralCollection = collection(db, `users/${currentUser.uid}/murais`);
    const newMuralDoc = await addDoc(muralCollection, {
        name,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp()
    });
    return newMuralDoc.id;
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

    await runTransaction(db, async (transaction) => {
      const taskRef = doc(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`, taskId);
      
      // Update the dragged task first
      transaction.update(taskRef, { boardId: destColId, orderIndex: newIndex });

      // Re-index tasks in the destination column
      const destColTasksQuery = query(
        collection(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`),
        where('boardId', '==', destColId),
        orderBy('orderIndex', 'asc')
      );
      const destColDocs = await getDocs(destColTasksQuery);
      destColDocs.docs.forEach((taskDoc, index) => {
          if (taskDoc.id !== taskId && index >= newIndex) {
              transaction.update(taskDoc.ref, { orderIndex: index + 1 });
          }
      });

      // Re-index tasks in the source column if it's different
      if (sourceColId !== destColId) {
        const sourceColTasksQuery = query(
            collection(db, `users/${currentUser.uid}/murais/${muralId}/tarefas`),
            where('boardId', '==', sourceColId),
            orderBy('orderIndex', 'asc')
        );
        const sourceColDocs = await getDocs(sourceColTasksQuery);
        sourceColDocs.docs.forEach((taskDoc, index) => {
            transaction.update(taskDoc.ref, { orderIndex: index });
        });
      }
    });
  };

  return {
    boards,
    columns,
    tasks,
    isLoadingBoards,
    isLoadingMuralContent,
    createMural,
    addTask,
    updateTask,
    handleColumnDragDrop,
    handleTaskDragDrop,
    // You'll need to expose a way to trigger this from the UI
    // For now, I'll return it, but it's not used by the page component yet.
    listenToMuralContent: listenToMuralContent 
  };
}
