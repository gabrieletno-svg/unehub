
'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { usePubNubContext } from '@/context/pubnub-context'; // Alterado
import { useAuth } from '@/context/auth-context';

type UnreadCounts = { [channelId: string]: number };

export function useChatNotifications() {
  const { pubnub } = usePubNubContext(); // Alterado para o hook de contexto personalizado
  const { currentUser } = useAuth();
  const [unreadCounts, setUnreadCounts] = useState<UnreadCounts>({});

  const totalUnreadCount = useMemo(() => {
    return Object.values(unreadCounts).reduce((acc, count) => acc + count, 0);
  }, [unreadCounts]);

  useEffect(() => {
    // Apenas executa a lógica se a pubnub e o currentUser existirem
    if (!pubnub || !currentUser) {
        setUnreadCounts({}); // Garante que a contagem é zerada no logout
        return;
    };

    const fetchInitialUnreadCount = async () => {
      try {
        const memberships = await pubnub.objects.getMemberships({
          uuid: currentUser.uid
        });
        const channels = memberships.data.map(m => m.channel.id);

        if (channels.length > 0) {
          const result = await pubnub.getUnreadMessageCount({
            channels: channels,
            uuid: currentUser.uid,
          });
          setUnreadCounts(result.channels);
        }
      } catch (e) {
        console.error("Error fetching initial unread count:", e);
      }
    };

    fetchInitialUnreadCount();

    const listener = {
      message: (messageEvent: any) => {
        // Apenas incrementa se a mensagem não for do utilizador atual
        if (messageEvent.publisher !== currentUser.uid) {
           setUnreadCounts(prev => ({
             ...prev,
             [messageEvent.channel]: (prev[messageEvent.channel] || 0) + 1,
           }));
        }
      },
    };

    pubnub.addListener(listener);

    return () => {
      // Remove o listener ao desmontar
      pubnub.removeListener(listener);
    };

  }, [pubnub, currentUser]); 
  
  const adjustUnreadCount = useCallback(async (channelId: string) => {
    // Apenas executa se a pubnub estiver disponível
    if (!pubnub || !currentUser) return;
    
    // Zera a contagem localmente de imediato para uma UI mais responsiva
    setUnreadCounts(prev => ({
      ...prev,
      [channelId]: 0,
    }));
    
    try {
      // Informa à PubNub que as mensagens foram lidas (zera a contagem no servidor)
      // Usar Date.now() * 10000 é uma forma de obter um timetoken aproximado
      await pubnub.setChannelUnread(
        {
          channels: [channelId],
          uuid: currentUser.uid,
          lastSeenTimetoken: Date.now() * 10000
        }
      );

    } catch (e) {
      console.error("Error setting unread count:", e);
      // Se falhar, poderia-se reverter a contagem local, mas por simplicidade mantemos assim.
    }
  }, [pubnub, currentUser]);


  return { unreadCounts, totalUnreadCount, adjustUnreadCount };
}
