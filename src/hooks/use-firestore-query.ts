'use client';

import { useState, useEffect, useSubscription, useMemo } from 'react';
import { onSnapshot, Query, DocumentData } from 'firebase/firestore';
import { useToast } from './use-toast';

export function useFirestoreQuery<T>(query: Query<DocumentData> | null) {
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const subscription = useMemo(
    () => ({
      getCurrentValue: () => {
        // We will manage the data state ourselves via the listener
        return { data: [], isLoading: true };
      },
      subscribe: (callback: () => void) => {
        if (!query) {
          // If there's no query, immediately signal that we're "done" loading.
          callback();
          return () => {};
        }

        const unsubscribe = onSnapshot(
          query,
          (snapshot) => {
            // Data has been loaded/updated
            callback(); // Trigger a re-render in the component using the hook
          },
          (err) => {
            console.error('Firestore query error:', err);
            setError(err);
            toast({
              variant: 'destructive',
              title: 'Erro ao carregar dados',
              description: 'Não foi possível buscar as informações em tempo real.',
            });
            callback(); // Also trigger re-render on error
          }
        );
        return () => unsubscribe();
      },
    }),
    [query, toast] // The subscription logic only re-runs if the query itself changes
  );
  
  // useSubscription will manage the lifecycle, but we need another state
  // to hold the actual data from the snapshot.
  const [data, setData] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!query) {
      setData([]);
      setIsLoading(false);
      return;
    }

    // Set up a separate listener that only updates our data state
    const unsubscribe = onSnapshot(query, (snapshot) => {
      const result = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as T[];
      setData(result);
      setIsLoading(false); // We are no longer loading once we get the first snapshot
      setError(null);
    });

    return () => unsubscribe();
  }, [query]); // This effect is solely for getting data, not for lifecycle management

  // We use useSubscription primarily to trigger re-renders safely when data changes.
  useSubscription(subscription);

  // If there's no query, we are not loading.
  const finalIsLoading = query ? isLoading : false;

  return { data, isLoading: finalIsLoading, error };
}
