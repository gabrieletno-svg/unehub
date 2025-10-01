"use client";

import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, orderBy, Timestamp } from 'firebase/firestore';
import { startOfDay, endOfDay } from 'date-fns';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { useToast } from './use-toast';
import type { AgendaItem } from '@/lib/types';

export function useAgenda() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setAgendaItems([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());

    const q = query(
      collection(db, 'agenda'),
      where('uid', '==', currentUser.uid),
      where('date', '>=', todayStart),
      where('date', '<=', todayEnd),
      orderBy('date', 'asc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AgendaItem));
        setAgendaItems(items);
        setIsLoading(false);
      },
      (error) => {
        console.error("Error fetching agenda:", error);
        toast({
          variant: "destructive",
          title: "Erro ao carregar agenda",
        });
        setIsLoading(false);
      }
    );

    // Cleanup function to unsubscribe from the listener when the component unmounts
    return () => unsubscribe();
  }, [currentUser, toast]);

  return { agendaItems, isLoading };
}
