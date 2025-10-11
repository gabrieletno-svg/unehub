
'use client';

import { useMemo } from 'react';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { useUser, useFirebase, useMemoFirebase } from '@/firebase';
import type { Summary } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';

export function useSummaries() {
  const { user: currentUser, isAuthReady } = useUser();
  const { firestore: db } = useFirebase();

  const summariesQuery = useMemoFirebase(() => {
    // Bloqueia a execução se o Firebase não estiver pronto ou não houver utilizador
    if (!isAuthReady || !currentUser?.uid || !db) return null;
    return query(
      collection(db, 'summaries'),
      where('uid', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );
  }, [isAuthReady, currentUser?.uid, db]);
  
  const { data: summaries, isLoading } = useFirestoreQuery<Summary>(summariesQuery);

  const groupedSummaries = useMemo(() => {
    if (!summaries) return {};
    return summaries.reduce((acc, summary) => {
      const room = summary.roomName || 'Sala Desconhecida';
      if (!acc[room]) {
        acc[room] = [];
      }
      acc[room].push(summary);
      return acc;
    }, {} as Record<string, Summary[]>);
  }, [summaries]);

  return { summaries: summaries || [], isLoading, groupedSummaries };
}
