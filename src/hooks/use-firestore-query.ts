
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
    // Se não houver consulta, não faz nada e define o carregamento como falso.
    if (!query) {
      setData([]);
      setIsLoading(false);
      return;
    }

    // Inicia o carregamento sempre que uma nova consulta é recebida.
    setIsLoading(true);

    // Cria a subscrição ao Firestore.
    const unsubscribe = onSnapshot(
      query,
      (snapshot) => {
        // Quando os dados chegam, atualiza o estado.
        const result = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as T[];
        setData(result);
        setIsLoading(false); // Carregamento concluído.
        setError(null);
      },
      (err) => {
        // Em caso de erro na subscrição.
        console.error('Firestore query error:', err);
        setError(err);
        toast({
          variant: 'destructive',
          title: 'Erro ao carregar dados',
          description: 'Não foi possível buscar as informações em tempo real.',
        });
        setIsLoading(false); // Para o carregamento em caso de erro.
      }
    );

    // A função de limpeza do useEffect.
    // O React executa esta função quando o componente é desmontado
    // ou quando a dependência 'query' muda, garantindo que a subscrição
    // antiga é cancelada antes de criar uma nova.
    return () => unsubscribe();
  }, [query, toast]); // A dependência 'toast' é estável.

  return { data, isLoading, error };
}
