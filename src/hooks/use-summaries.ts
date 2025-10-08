
'use client';

import { useMemo } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import type { Summary } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';
import { useMemoFirebase } from './use-memo-firebase';

export function useSummaries() {
  const { currentUser } = useAuth();

  const summariesQuery = useMemoFirebase(() => {
    if (!currentUser?.uid) return null;
    return query(
      collection(db, 'summaries'),
      where('uid', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );
  }, [currentUser?.uid]);
  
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

    