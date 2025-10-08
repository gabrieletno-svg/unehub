
'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { usePubNub } from 'pubnub-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { useChatNotifications } from '@/hooks/use-chat-notifications';
import { collection, doc, getDoc, setDoc } from 'firebase/firestore';
import { Loader2, MessageSquareText } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Channel, UserProfile } from '@/lib/types';
import { ChannelList } from '@/components/chat/channel-list';
import { ConversationWindow } from '@/components/chat/conversation-window';
import { useIsMobile } from '@/hooks/use-mobile';
import { usePubNubContext } from '@/context/pubnub-context';


const generateDMChannelId = (uid1: string, uid2: string) => `dm.${[uid1, uid2].sort().join('_')}`;
const generateGroupChannelId = (name: string) => `channel.${name.toLowerCase().replace(/\s+/g, '-')}`;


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


  const fetchChannels = useCallback(async () => {
    if (!pubnub || !currentUser) return;
    setIsLoading(true);
    try {
        const memberships = await pubnub.objects.getMemberships({ uuid: currentUser.uid, include: { custom: true, channel: 'custom' } });
        
        const userChannels: Channel[] = [];
        const userDMs: Channel[] = [];

        for (const membership of memberships.data) {
            const channelId = membership.channel.id;
            
            if (channelId.startsWith('channel.')) {
                userChannels.push({
                    id: channelId,
                    name: membership.channel.name || 'Canal',
                    description: membership.channel.custom?.description as string | undefined,
                    type: 'channel',
                    custom: membership.custom,
                });
            } else if (channelId.startsWith('dm.')) {
                const otherUserId = channelId.replace('dm.', '').replace(currentUser.uid, '').replace('_', '');
                
                if (db) {
                    const userDoc = await getDoc(doc(db, 'users', otherUserId));
                    if (userDoc.exists()) {
                        const userData = userDoc.data() as UserProfile;
                        userDMs.push({
                            id: channelId,
                            name: userData.displayName || userData.email,
                            avatar: userData.photoURL,
                            type: 'dm',
                            custom: membership.custom,
                        });
                    }
                }
            }
        }
        setChannels(userChannels);
        setDirectMessages(userDMs);

    } catch (e) {
      console.error("Error fetching channels:", e);
      toast({ variant: 'destructive', title: 'Erro ao carregar os seus canais de chat.' });
    } finally {
        setIsLoading(false);
    }
  }, [pubnub, currentUser, db, toast]);

  useEffect(() => {
    // A inicialização geral é controlada pelo `isPubNubLoading` do contexto,
    // então aqui só precisamos carregar os canais quando a pubnub estiver pronta.
    if (!isPubNubLoading) {
      fetchChannels();
    }
  }, [isPubNubLoading, fetchChannels]);
  
  const handleSelectChat = useCallback((chat: Channel) => {
    setSelectedChat(chat);
    adjustUnreadCount(chat.id);
  }, [adjustUnreadCount]);

  const handleAddChannel = useCallback(async (name: string, description: string) => {
      if (!pubnub || !currentUser) return;
      const channelId = generateGroupChannelId(name);
      
      try {
          await pubnub.objects.setChannelMetadata({
              channel: channelId,
              data: { name, custom: { description, createdBy: currentUser.uid } },
          });
          await pubnub.objects.setMemberships({
              channels: [channelId],
              uuid: currentUser.uid,
          });
          toast({ title: 'Canal criado com sucesso!' });
          fetchChannels(); // Recarrega a lista
      } catch (e) {
          toast({ variant: 'destructive', title: 'Erro ao criar canal.' });
      }
  }, [pubnub, currentUser, toast, fetchChannels]);

  const handleAddDirectMessage = useCallback(async (user: UserProfile) => {
      if (!pubnub || !currentUser) return;
      const channelId = generateDMChannelId(currentUser.uid, user.uid);
      
      try {
          // Garante que o outro utilizador também faz parte do canal
           await pubnub.objects.setMemberships({
              uuid: user.uid,
              channels: [channelId]
          });
          
          // Adiciona o canal para o utilizador atual e seleciona-o
          const newDM: Channel = {
              id: channelId,
              name: user.displayName || user.email,
              avatar: user.photoURL,
              type: 'dm',
          };

          if (!directMessages.some(dm => dm.id === newDM.id)) {
            setDirectMessages(prev => [newDM, ...prev]);
          }
          handleSelectChat(newDM);

      } catch (e) {
          console.error(e);
          toast({ variant: 'destructive', title: 'Erro ao iniciar conversa.' });
      }

  }, [pubnub, currentUser, toast, handleSelectChat, directMessages]);
  

  const showConversation = isMobile && selectedChat;
  const showChannelList = !isMobile || !selectedChat;

  if (isPubNubLoading || isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-full font-sans">
      {/* Sidebar de Canais */}
      <aside className={cn(
        'h-full w-full flex-shrink-0 border-r border-border md:w-80 md:flex',
        showConversation ? 'hidden' : 'flex'
      )}>
         <ChannelList 
            channels={channels}
            directMessages={directMessages}
            selectedChat={selectedChat}
            onSelectChat={handleSelectChat}
            onAddChannel={handleAddChannel}
            onAddDirectMessage={handleAddDirectMessage}
         />
      </aside>

      {/* Janela de Conversa Principal */}
      <main className={cn(
          'h-full flex-1',
          showChannelList && isMobile ? 'hidden' : 'flex'
      )}>
        {selectedChat ? (
          <ConversationWindow chat={selectedChat} onBack={() => setSelectedChat(null)} />
        ) : (
          <div className="hidden h-full flex-1 items-center justify-center text-muted-foreground md:flex">
            <div className="text-center">
              <MessageSquareText className="mx-auto h-12 w-12" />
              <p className="mt-4 text-lg">Selecione uma conversa para começar.</p>
              <p className="text-sm">Pode iniciar uma nova conversa ou criar um canal na barra lateral.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
