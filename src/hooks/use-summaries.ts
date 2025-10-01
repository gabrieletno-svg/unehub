
'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import type { Summary } from '@/lib/types';
import { useToast } from './use-toast';

export function useSummaries() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setIsLoading(false);
      setSummaries([]);
      return;
    }

    setIsLoading(true);
    const q = query(
      collection(db, 'summaries'),
      where('uid', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const userSummaries = snapshot.docs.map(
          (doc) => ({ id: doc.id, ...doc.data() } as Summary)
        );
        setSummaries(userSummaries);
        setIsLoading(false);
      },
      (error) => {
        console.error('Error fetching real-time summaries:', error);
        toast({
          variant: 'destructive',
          title: 'Erro ao buscar resumos',
          description: 'Não foi possível carregar os resumos das reuniões.',
        });
        setIsLoading(false);
      }
    );

    // Cleanup function to unsubscribe from the listener when the component unmounts
    return () => unsubscribe();
  }, [currentUser, toast]);

  const groupedSummaries = useMemo(() => {
    return summaries.reduce((acc, summary) => {
      const room = summary.roomName || 'Sala Desconhecida';
      if (!acc[room]) {
        acc[room] = [];
      }
      acc[room].push(summary);
      return acc;
    }, {} as Record<string, Summary[]>);
  }, [summaries]);

  return { summaries, isLoading, groupedSummaries };
}
