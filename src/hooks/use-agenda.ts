
"use client";

import { useMemo } from 'react';
import { collection, query, where, orderBy, Timestamp } from 'firebase/firestore';
import { startOfDay, endOfDay } from 'date-fns';
import { useUser, useFirebase } from '@/firebase';
import type { AgendaItem } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';
import { useMemoFirebase } from './use-memo-firebase';

export function useAgenda() {
  const { user: currentUser } = useUser();
  const { firestore: db } = useFirebase();
  
  const agendaQuery = useMemoFirebase(() => {
    if (!currentUser?.uid || !db) return null;

    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());

    return query(
      collection(db, 'agenda'),
      where('uid', '==', currentUser.uid),
      where('date', '>=', todayStart),
      where('date', '<=', todayEnd),
      orderBy('date', 'asc')
    );
  }, [currentUser?.uid, db]);

  const { data: agendaItems, isLoading } = useFirestoreQuery<AgendaItem>(agendaQuery);

  return { agendaItems: agendaItems || [], isLoading };
}
