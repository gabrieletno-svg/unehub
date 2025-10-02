'use client';

import { useState, useEffect } from 'react';
import { onSnapshot, Query, DocumentData } from 'firebase/firestore';
import { useToast } from './use-toast';

export function useFirestoreQuery<T>(query: Query<DocumentData> | null) {
  const [data, setData] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    // If the query is null (e.g., user not logged in yet), we are not loading,
    // and we ensure the data is an empty array.
    if (!query) {
      setData([]);
      setIsLoading(false);
      return;
    }

    // If a valid query is provided, start loading.
    setIsLoading(true);

    const unsubscribe = onSnapshot(
      query,
      (snapshot) => {
        const result = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as T[];
        setData(result);
        setIsLoading(false);
        setError(null);
      },
      (err) => {
        console.error("Firestore query error:", err);
        setError(err);
        toast({
          variant: "destructive",
          title: "Erro ao carregar dados",
          description: "Não foi possível buscar as informações em tempo real.",
        });
        setIsLoading(false);
      }
    );

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, [query, toast]); // Re-run effect if the query object itself changes

  return { data, isLoading, error };
}
