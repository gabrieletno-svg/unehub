
'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { useChatNotifications } from '@/hooks/use-chat-notifications';
import { collection, doc, onSnapshot } from 'firebase/firestore';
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
  const { currentUser, db, loading: isAuthLoading } = useAuth();
  const { toast } = useToast();
  const { adjustUnreadCount } = useChatNotifications();
  
  const [channels, setChannels] = useState<Channel[]>([]);
  const [directMessages, setDirectMessages] = useState<Channel[]>([]);
  const [selectedChat, setSelectedChat] = useState<Channel | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isMobile = useIsMobile();
  const userListenersRef = useRef<(() => void)[]>([]);


  const fetchChannels = useCallback(() => {
    if (!pubnub || !currentUser || !db) {
        setIsLoading(false);
        return;
    }
    
    // Limpa listeners antigos para evitar memory leaks
    userListenersRef.current.forEach(unsubscribe => unsubscribe());
    userListenersRef.current = [];
    
    pubnub.objects.getMemberships({ uuid: currentUser.uid, include: { custom: true, channel: 'custom' } })
        .then(memberships => {
            const userChannels: Channel[] = [];
            const dmChannels: {id: string, custom: any}[] = [];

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
                    dmChannels.push({ id: channelId, custom: membership.custom });
                }
            }
            setChannels(userChannels);
            
            // Lógica para DMs com onSnapshot
            const dmMap = new Map<string, Channel>();
            if (dmChannels.length === 0) {
                 setDirectMessages([]);
                 setIsLoading(false);
                 return;
            }

            let resolvedDMs = 0;
            dmChannels.forEach(dmChannel => {
                const otherUserId = dmChannel.id.replace('dm.', '').replace(currentUser.uid, '').replace('_', '');
                
                const userDocRef = doc(db, 'users', otherUserId);
                
                const unsubscribe = onSnapshot(userDocRef, (userDoc) => {
                    if (userDoc.exists()) {
                        const userData = userDoc.data() as UserProfile;
                        dmMap.set(dmChannel.id, {
                            id: dmChannel.id,
                            name: userData.displayName || userData.email,
                            avatar: userData.photoURL,
                            type: 'dm',
                            custom: dmChannel.custom,
                        });
                        
                         // Atualiza o estado com a lista de DMs atual
                        setDirectMessages(Array.from(dmMap.values()));
                    }
                    
                    resolvedDMs++;
                    if (resolvedDMs === dmChannels.length) {
                        setIsLoading(false);
                    }
                }, (error) => {
                    console.error("Error with user snapshot:", error);
                    toast({ variant: 'destructive', title: 'Erro ao carregar detalhes de uma conversa.' });
                    resolvedDMs++;
                    if (resolvedDMs === dmChannels.length) {
                        setIsLoading(false);
                    }
                });
                userListenersRef.current.push(unsubscribe);
            });
        })
        .catch(e => {
            console.error("Error fetching channels:", e);
            toast({ variant: 'destructive', title: 'Erro ao carregar os seus canais de chat.' });
            setIsLoading(false);
        });

  }, [pubnub, currentUser, db, toast]);

  useEffect(() => {
    // Limpa os listeners do Firestore quando o componente desmonta
    return () => {
        userListenersRef.current.forEach(unsubscribe => unsubscribe());
    };
  }, []);

  useEffect(() => {
    // Apenas carrega os canais quando a autenticação e o pubnub não estiverem a carregar.
    if (!isAuthLoading && !isPubNubLoading) {
      if (pubnub && currentUser && db) {
        setIsLoading(true);
        fetchChannels();
      } else {
        // Se alguma das dependências não estiver pronta, para de carregar.
        setIsLoading(false);
      }
    }
  }, [isAuthLoading, isPubNubLoading, pubnub, currentUser, db, fetchChannels]);
  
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
          fetchChannels();
      } catch (e) {
          toast({ variant: 'destructive', title: 'Erro ao criar canal.' });
      }
  }, [pubnub, currentUser, toast, fetchChannels]);

  const handleAddDirectMessage = useCallback(async (user: UserProfile) => {
      if (!pubnub || !currentUser) return;
      const channelId = generateDMChannelId(currentUser.uid, user.uid);
      
      try {
           await pubnub.objects.setMemberships({
              uuid: user.uid,
              channels: [channelId]
          });
          
          await pubnub.objects.setMemberships({
             uuid: currentUser.uid,
             channels: [channelId]
          });
          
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

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-full font-sans">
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
