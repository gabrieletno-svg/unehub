
'use client';

import { useMemo } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import type { Task } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';
import { useMemoFirebase } from './use-memo-firebase';

export function useTaskStore(boardId: string) {
  const { currentUser, db } = useAuth();

  const tasksQuery = useMemoFirebase(() => {
    if (!currentUser?.uid || !db || !boardId) return null;
    
    // Busca tarefas associadas a um mural específico.
    // No futuro, podemos adicionar uma verificação se o currentUser tem acesso a este boardId.
    return query(collection(db, 'tasks'), where('boardId', '==', boardId));
  }, [currentUser?.uid, db, boardId]);

  const { data: tasks, isLoading, error } = useFirestoreQuery<Task>(tasksQuery);

  return { tasks: tasks || [], isLoading, error };
}

    