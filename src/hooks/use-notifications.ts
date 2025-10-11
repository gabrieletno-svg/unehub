
"use client";

import { useCallback } from 'react';
import { collection, query, where, orderBy, addDoc, Timestamp } from 'firebase/firestore';
import { useUser, useFirebase, useMemoFirebase } from '@/firebase';
import type { Notification, AgendaItem } from '@/lib/types';
import { useFirestoreQuery } from './use-firestore-query';

export function useNotifications() {
  const { user: currentUser, isAuthReady } = useUser();
  const { firestore: db } = useFirebase();

  const notificationsQuery = useMemoFirebase(() => {
    // Bloqueia a execução se o Firebase não estiver pronto ou não houver utilizador
    if (!isAuthReady || !currentUser?.uid || !db) return null;

    return query(
      collection(db, 'notifications'),
      where('uid', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );
  }, [isAuthReady, currentUser?.uid, db]);

  const { data: notifications, isLoading } = useFirestoreQuery<Notification>(notificationsQuery);

  const createDailyAgendaNotification = useCallback(async (agenda: AgendaItem[]) => {
    if (!currentUser || agenda.length === 0 || !db) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const notificationKey = `dailyAgendaNotif_${currentUser.uid}_${todayStr}`;

    try {
        if (localStorage.getItem(notificationKey)) {
          return;
        }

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
