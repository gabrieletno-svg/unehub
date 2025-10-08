
'use client';

import { useEffect, useState, useMemo } from 'react';
import { usePubNub } from 'pubnub-react';
import { useAuth } from '@/context/auth-context';

export function useChatNotifications() {
  const pubnub = usePubNub();
  const { currentUser } = useAuth();
  const [totalUnreadCount, setTotalUnreadCount] = useState(0);

  useEffect(() => {
    if (!pubnub || !currentUser) return;

    const fetchInitialUnreadCount = async () => {
      try {
        // Obter todos os grupos de canais do utilizador (públicos, dms)
        const result = await pubnub.channelGroups.listChannels({
          channelGroup: 'public_channels' // Adicione outros grupos aqui se necessário
        });
        
        const allChannels = [...result.channels];
        
        // Obter contagem de não lidas para todos os canais
        const unreadResult = await pubnub.getUnreadMessageCount({
          channels: allChannels,
          channelGroups: ['public_channels']
        });
        
        const total = Object.values(unreadResult.channels).reduce((acc: number, count: any) => acc + count, 0);
        setTotalUnreadCount(total);

      } catch (e) {
        console.error("Error fetching initial unread count:", e);
      }
    };

    fetchInitialUnreadCount();

    const listener = {
      message: (messageEvent: any) => {
        // Incrementa a contagem de não lidas quando uma nova mensagem chega
        // Apenas se a mensagem não for do próprio utilizador
        if (messageEvent.publisher !== currentUser.uid) {
           setTotalUnreadCount(prev => prev + 1);
        }
      },
    };

    pubnub.addListener(listener);

    return () => {
      pubnub.removeListener(listener);
    };

  }, [pubnub, currentUser]);

  // Hook para decrementar a contagem quando uma conversa é lida
  useEffect(() => {
    const handleReset = async (channelId: string) => {
        if (!pubnub) return;
        try {
            const result = await pubnub.getUnreadMessageCount({ channels: [channelId] });
            const channelUnreadCount = result.channels[channelId] || 0;
            if (channelUnreadCount > 0) {
                setTotalUnreadCount(prev => Math.max(0, prev - channelUnreadCount));
            }
        } catch (e) {
            console.error("Error adjusting unread count:", e);
        }
    }
    
    const originalReset = pubnub?.resetUnreadMessageCount;
    if (pubnub && originalReset) {
        pubnub.resetUnreadMessageCount = async (args) => {
            handleReset(args.channel);
            return originalReset.call(pubnub, args);
        }
    }

    return () => {
        if (pubnub && originalReset) {
            pubnub.resetUnreadMessageCount = originalReset;
        }
    }

  }, [pubnub]);
  

  return { totalUnreadCount };
}
