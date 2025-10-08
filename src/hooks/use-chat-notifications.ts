
'use client';

import { useMemo, useEffect, useState } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { useAuth } from '@/context/auth-context';
import { useFirestoreQuery } from './use-firestore-query';
import type { Channel } from '@/lib/types';
import { useMemoFirebase } from './use-memo-firebase';

export function useChatNotifications() {
  const { currentUser, db } = useAuth();
  const [totalUnreadCount, setTotalUnreadCount] = useState(0);

  const dmsQuery = useMemoFirebase(() => {
    if (!currentUser || !db) return null;
    return query(collection(db, 'directMessages'), where('members', 'array-contains', currentUser.uid));
  }, [currentUser, db]);

  const channelsQuery = useMemoFirebase(() => {
    if (!currentUser || !db) return null;
    return query(collection(db, 'channels'), where('members', 'array-contains', currentUser.uid));
  }, [currentUser, db]);

  const { data: directMessages } = useFirestoreQuery<Channel>(dmsQuery);
  const { data: channels } = useFirestoreQuery<Channel>(channelsQuery);
  
  useEffect(() => {
    if (!currentUser) {
        setTotalUnreadCount(0);
        return;
    }

    const allChats = [...(directMessages || []), ...(channels || [])];
    
    const total = allChats.reduce((acc, chat) => {
        const unread = chat.unreadCount?.[currentUser.uid] || 0;
        return acc + unread;
    }, 0);

    setTotalUnreadCount(total);

  }, [directMessages, channels, currentUser]);

  return { totalUnreadCount };
}
