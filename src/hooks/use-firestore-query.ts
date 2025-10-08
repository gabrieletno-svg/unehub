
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
    // Se a query for nula (e.g., utilizador ainda não autenticado),
    // não fazemos nada. Definimos o carregamento como falso e retornamos dados vazios.
    if (!query) {
      setData([]);
      setIsLoading(false);
      return;
    }

    // Se uma query válida for fornecida, começamos a carregar.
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

    // Limpa a subscrição ao desmontar
    return () => unsubscribe();
  }, [query, toast]); // Re-executa o efeito se o objeto da query mudar

  return { data, isLoading, error };
}

    