
'use client';

import { useMemo } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import type { Task } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';
import { useMemoFirebase } from './use-memo-firebase';

export function useTaskStore() {
  const { currentUser } = useAuth();

  const tasksQuery = useMemoFirebase(() => {
    if (!currentUser?.uid) return null;
    return query(collection(db, 'tasks'), where('uid', '==', currentUser.uid));
  }, [currentUser?.uid]);

  const { data: tasks, isLoading, error } = useFirestoreQuery<Task>(tasksQuery);

  return { tasks: tasks || [], isLoading, error };
}

    