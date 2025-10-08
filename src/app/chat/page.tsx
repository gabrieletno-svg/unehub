
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { usePubNubContext } from '@/context/pubnub-context';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { ChannelList } from '@/components/chat/channel-list';
import { ConversationWindow } from '@/components/chat/conversation-window';
import type { Channel, UserProfile } from '@/lib/types';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';
import { useChatNotifications } from '@/hooks/use-chat-notifications';


export default function ChatPage() {
  const { pubnub, isPubNubLoading } = usePubNubContext();
  const { currentUser, db } = useAuth();
  const { toast } = useToast();
  const { adjustUnreadCount } = useChatNotifications();

  const [channels, setChannels] = useState<Channel[]>([]);
  const [directMessages, setDirectMessages] = useState<Channel[]>([]);
  const [selectedChat, setSelectedChat] = useState<Channel | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isMobile = useIsMobile();
  
  const fetchChannelsAndDMs = useCallback(async () => {
    if (!pubnub || !currentUser) return;
    setIsLoading(true);
    try {
        const result = await pubnub.objects.getMemberships({
            uuid: currentUser.uid,
            include: {
                custom: true,
                channel: {
                    custom: true,
                }
            }
        });

        const userChannels: Channel[] = [];
        const userDMs: Channel[] = [];

        for (const membership of result.data) {
            const channelData = membership.channel;

            const isDm = channelData.id.startsWith('dm.');
            
            const chat: Channel = {
                id: channelData.id,
                name: channelData.name || 'Canal Sem Nome',
                description: channelData.description,
                type: isDm ? 'dm' : 'channel',
                custom: channelData.custom,
            };

            if (isDm) {
                 // Para DMs, o nome e o avatar são do outro utilizador
                const otherUserId = channelData.id.replace('dm.', '').replace(currentUser.uid, '').replace('_', '');
                
                // Se já temos a informação no custom, usamos.
                if (channelData.custom && channelData.custom[otherUserId]) {
                    chat.name = channelData.custom[otherUserId].displayName || channelData.custom[otherUserId].email;
                    chat.avatar = channelData.custom[otherUserId].photoURL;
                }
                userDMs.push(chat);
            } else {
                userChannels.push(chat);
            }
        }
        
        // Ordena para uma exibição consistente
        userChannels.sort((a, b) => a.name.localeCompare(b.name));
        userDMs.sort((a, b) => a.name.localeCompare(b.name));

        setChannels(userChannels);
        setDirectMessages(userDMs);

        // Se nenhum chat estiver selecionado, seleciona o primeiro canal ou DM.
        if (!selectedChat) {
          const firstChat = userChannels[0] || userDMs[0];
          if(firstChat) handleSelectChat(firstChat);
        }

    } catch (e) {
      console.error("Failed to fetch channels:", e);
      toast({ variant: 'destructive', title: 'Erro ao carregar os seus chats.' });
    } finally {
        setIsLoading(false);
    }
  }, [pubnub, currentUser, toast]);


  useEffect(() => {
    if (pubnub && currentUser) {
        fetchChannelsAndDMs();
    }
  }, [pubnub, currentUser, fetchChannelsAndDMs]);
  
  const handleSelectChat = (chat: Channel) => {
    setSelectedChat(chat);
    adjustUnreadCount(chat.id); // Marca como lido
  };

  const handleAddChannel = async (name: string, description: string) => {
    if (!pubnub || !currentUser) return;
    const channelId = `channel.${name.toLowerCase().replace(/\s+/g, '-')}`;
    try {
        await pubnub.objects.setChannelMetadata({
            channel: channelId,
            data: { name, description }
        });
        await pubnub.objects.setMemberships({
            channels: [{ id: channelId }],
            uuid: currentUser.uid
        });
        toast({ title: "Canal criado!", description: `Agora pode conversar em #${name}` });
        fetchChannelsAndDMs();
    } catch (e) {
        toast({ variant: 'destructive', title: "Erro ao criar canal." });
    }
  };

 const handleAddDirectMessage = async (user: UserProfile) => {
    if (!pubnub || !currentUser) return;
    
    // Cria um ID de canal consistente para DM
    const channelId = ['dm', currentUser.uid, user.uid].sort().join('.');

    // Verifica se a DM já existe
    if (directMessages.some(dm => dm.id === channelId)) {
        const existingDM = directMessages.find(dm => dm.id === channelId);
        if (existingDM) {
            handleSelectChat(existingDM);
        }
        return;
    }

    try {
        // Guarda os detalhes de ambos os utilizadores nos metadados do canal
        const channelCustomData = {
          [currentUser.uid]: {
            displayName: currentUser.displayName || currentUser.email,
            photoURL: currentUser.photoURL,
            email: currentUser.email,
          },
          [user.uid]: {
            displayName: user.displayName || user.email,
            photoURL: user.photoURL,
            email: user.email,
          },
        };

        // Cria o canal na PubNub
        await pubnub.objects.setChannelMetadata({
            channel: channelId,
            data: {
                name: `DM entre ${currentUser.displayName} e ${user.displayName}`,
                custom: channelCustomData
            }
        });

        // Adiciona ambos os utilizadores como membros
        await pubnub.objects.setMemberships({
            uuid: currentUser.uid,
            channels: [{ id: channelId }]
        });
        await pubnub.objects.setMemberships({
            uuid: user.uid,
            channels: [{ id: channelId }]
        });
        
        toast({ title: 'Conversa iniciada!', description: `Agora pode conversar com ${user.displayName || user.email}.` });
        fetchChannelsAndDMs();
    } catch (e) {
        console.error("Error creating DM:", e);
        toast({ variant: 'destructive', title: 'Erro ao iniciar conversa.' });
    }
  };


  const showConversation = selectedChat && (!isMobile || (isMobile && !!selectedChat));
  const showChannelList = !isMobile || (isMobile && !selectedChat);
  
  if (isLoading || isPubNubLoading) {
    return (
        <div className="flex h-full w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
    );
  }

  return (
    <div className="flex h-full">
      <aside className={cn('h-full border-r', showChannelList ? 'block w-full md:w-80' : 'hidden')}>
        <ChannelList
          channels={channels}
          directMessages={directMessages}
          selectedChat={selectedChat}
          onSelectChat={handleSelectChat}
          onAddChannel={handleAddChannel}
          onAddDirectMessage={handleAddDirectMessage}
        />
      </aside>
      <main className={cn('h-full flex-1', showConversation ? 'block' : 'hidden')}>
        {selectedChat ? (
          <ConversationWindow chat={selectedChat} onBack={() => setSelectedChat(null)} />
        ) : (
          <div className="hidden h-full flex-col items-center justify-center text-center text-muted-foreground md:flex">
            <h2 className="text-xl font-medium">Bem-vindo ao Chat UneHub</h2>
            <p>Selecione uma conversa para começar.</p>
          </div>
        )}
      </main>
    </div>
  );
}
