
"use client";

import { useMemo } from 'react';
import { collection, query, where, orderBy, Timestamp } from 'firebase/firestore';
import { startOfDay, endOfDay } from 'date-fns';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import type { AgendaItem } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';
import { useMemoFirebase } from './use-memo-firebase';

export function useAgenda() {
  const { currentUser } = useAuth();
  
  const agendaQuery = useMemoFirebase(() => {
    if (!currentUser?.uid) return null;

    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());

    return query(
      collection(db, 'agenda'),
      where('uid', '==', currentUser.uid),
      where('date', '>=', todayStart),
      where('date', '<=', todayEnd),
      orderBy('date', 'asc')
    );
  }, [currentUser?.uid]);

  const { data: agendaItems, isLoading, error } = useFirestoreQuery<AgendaItem>(agendaQuery);

  // Optional: You can handle the error here, e.g., by showing a toast
  // The useFirestoreQuery hook already logs the error to the console.

  return { agendaItems: agendaItems || [], isLoading };
}
