
"use client";

import { useCallback } from 'react';
import { collection, query, where, onSnapshot, orderBy, addDoc, Timestamp } from 'firebase/firestore';
import { useUser, useFirebase } from '@/firebase';
import type { Notification, AgendaItem } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';
import { useMemoFirebase } from './use-memo-firebase';

export function useNotifications() {
  const { user: currentUser } = useUser();
  const { firestore: db } = useFirebase();

  const notificationsQuery = useMemoFirebase(() => {
    if (!currentUser?.uid || !db) return null;

    return query(
      collection(db, 'notifications'),
      where('uid', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );
  }, [currentUser?.uid, db]);

  const { data: notifications, isLoading, error } = useFirestoreQuery<Notification>(notificationsQuery);

  const createDailyAgendaNotification = useCallback(async (agenda: AgendaItem[]) => {
    if (!currentUser || agenda.length === 0 || !db) return;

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
  }, [currentUser, db]);

  return { notifications: notifications || [], isLoading, createDailyAgendaNotification };
}
