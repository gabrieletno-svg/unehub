'use client';

import { useState, useEffect } from 'react';
import { onValue, off, Query } from 'firebase/database';
import { useToast } from './use-toast';
import { useMemoFirebase } from './use-memo-firebase';

export function useRTDBQuery<T>(query: Query | null) {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  // O uso do useMemoFirebase previne a recriação da subscrição ao RTDB
  // a cada re-renderização, um ganho crítico de performance para o chat.
  const memoizedQuery = useMemoFirebase(() => query, [query]);

  useEffect(() => {
    if (!memoizedQuery) {
      setData(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const handleValue = (snapshot: any) => {
      setData(snapshot.val());
      setIsLoading(false);
      setError(null);
    };

    const handleError = (err: Error) => {
      console.error('RTDB query error:', err);
      setError(err);
      toast({
        variant: 'destructive',
        title: 'Erro ao carregar dados em tempo real',
        description: 'Não foi possível buscar as informações.',
      });
      setIsLoading(false);
    };

    onValue(memoizedQuery, handleValue, handleError);

    return () => {
      off(memoizedQuery, 'value', handleValue);
    };
  }, [memoizedQuery, toast]);

  return { data, isLoading, error };
}
