"use client";

import { useState, useEffect, useCallback } from 'react';
import { collection, query, where, onSnapshot, orderBy, addDoc, Timestamp, limit } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { useToast } from './use-toast';
import type { Notification, AgendaItem } from '@/lib/types';

export function useNotifications() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const q = query(
      collection(db, 'notifications'),
      where('uid', '==', currentUser.uid),
      orderBy('createdAt', 'desc'),
      limit(5)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const userNotifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
        setNotifications(userNotifications);
        setIsLoading(false);
      },
      (error) => {
        console.error("Error fetching notifications:", error);
        toast({
          variant: "destructive",
          title: "Erro ao carregar notificações",
        });
        setIsLoading(false);
      }
    );

    // Cleanup function to unsubscribe from the listener when the component unmounts
    return () => unsubscribe();
  }, [currentUser, toast]);

  const createDailyAgendaNotification = useCallback(async (agenda: AgendaItem[]) => {
    if (!currentUser || agenda.length === 0) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const notificationKey = `dailyAgendaNotif_${currentUser.uid}_${todayStr}`;

    if (localStorage.getItem(notificationKey)) {
      return;
    }

    try {
      const eventsCount = agenda.length;
      await addDoc(collection(db, "notifications"), {
        uid: currentUser.uid,
        message: `Você tem ${eventsCount} evento${eventsCount > 1 ? 's' : ''} na sua agenda hoje. Dê uma olhada!`,
        href: "/",
        read: false,
        createdAt: Timestamp.now(),
      });
      localStorage.setItem(notificationKey, 'true');
    } catch (error) {
      console.error("Error creating daily agenda notification: ", error);
    }
  }, [currentUser]);

  return { notifications, isLoading, createDailyAgendaNotification };
}
