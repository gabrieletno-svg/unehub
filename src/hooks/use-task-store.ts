
'use client';

import { useMemo } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import type { Task } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';
import { useMemoFirebase } from './use-memo-firebase';

export function useTaskStore() {
  const { currentUser, db } = useAuth();

  const tasksQuery = useMemoFirebase(() => {
    if (!currentUser?.uid || !db) return null;
    return query(collection(db, 'tasks'), where('uid', '==', currentUser.uid));
  }, [currentUser?.uid, db]);

  const { data: tasks, isLoading, error } = useFirestoreQuery<Task>(tasksQuery);

  return { tasks: tasks || [], isLoading, error };
}
