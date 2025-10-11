
"use client";

import { useMemo } from 'react';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { startOfDay, endOfDay } from 'date-fns';
import { useUser, useFirebase, useMemoFirebase } from '@/firebase';
import type { AgendaItem } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';

export function useAgenda() {
  const { user: currentUser, isAuthReady } = useUser();
  const { firestore: db } = useFirebase();
  
  const agendaQuery = useMemoFirebase(() => {
    // Bloqueia a execução se o Firebase não estiver pronto ou não houver utilizador
    if (!isAuthReady || !currentUser?.uid || !db) return null;

    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());

    return query(
      collection(db, 'agenda'),
      where('uid', '==', currentUser.uid),
      where('date', '>=', todayStart),
      where('date', '<=', todayEnd),
      orderBy('date', 'asc')
    );
  }, [isAuthReady, currentUser?.uid, db]);

  const { data: agendaItems, isLoading } = useFirestoreQuery<AgendaItem>(agendaQuery);

  return { agendaItems: agendaItems || [], isLoading };
}
