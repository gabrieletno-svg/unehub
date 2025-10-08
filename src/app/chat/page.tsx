
'use client';

import React, { useState, useEffect } from 'react';
import { ChannelList } from '@/components/chat/channel-list';
import { ConversationWindow } from '@/components/chat/conversation-window';
import { Menu, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Channel, UserProfile } from '@/lib/types';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import { usePubNub } from 'pubnub-react';
import { useChatNotifications } from '@/hooks/use-chat-notifications';


export default function ChatPage() {
  const pubnub = usePubNub();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [directMessages, setDirectMessages] = useState<Channel[]>([]);
  const [selectedChat, setSelectedChat] = useState<Channel | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  
  const isMobile = useIsMobile();
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const { adjustUnreadCount } = useChatNotifications();

  useEffect(() => {
    if (!pubnub || !currentUser) return;

    const fetchChannelsAndDMs = async () => {
      try {
        const result = await pubnub.objects.getMemberships({
            uuid: currentUser.uid,
            include: {
                channel: 'custom',
            }
        });
        
        const appChannels: Channel[] = [];
        const appDMs: Channel[] = [];
        const allChannelIds: string[] = [];

        result.data.forEach(membership => {
            const channelData = membership.channel;
            allChannelIds.push(channelData.id);

            if (channelData.id.startsWith('channel.')) {
                 appChannels.push({
                    id: channelData.id,
                    name: channelData.name || 'Canal sem nome',
                    description: channelData.description,
                    type: 'channel',
                    custom: channelData.custom,
                 });
            } else if (channelData.id.startsWith('dm.')) {
                // Para DMs, o nome e avatar são do outro utilizador
                const members = channelData.custom?.members as UserProfile[] || [];
                const otherMember = members.find(m => m.uid !== currentUser.uid);
                appDMs.push({
                    id: channelData.id,
                    name: otherMember?.displayName || otherMember?.email || 'Conversa',
                    avatar: otherMember?.photoURL,
                    type: 'dm',
                    custom: channelData.custom,
                });
            }
        });

        setChannels(appChannels);
        setDirectMessages(appDMs);
        
        if (allChannelIds.length > 0) {
            pubnub.subscribe({ channels: allChannelIds });
        }

      } catch (e) {
        console.error("Error fetching channels and DMs:", e);
        toast({ variant: 'destructive', title: 'Erro ao carregar conversas.' });
      }
    };
    
    fetchChannelsAndDMs();

    const listener = {
      objects: (objectEvent: any) => {
          // Atualizar a lista de canais se o utilizador for adicionado/removido
          if (objectEvent.message.type === 'membership') {
              fetchChannelsAndDMs();
          }
      },
    };
    
    pubnub.addListener(listener);

    return () => {
      pubnub.removeListener(listener);
      pubnub.unsubscribeAll();
    };

  }, [pubnub, currentUser, toast]);
  
  const handleSelectChat = async (chat: Channel) => {
    setSelectedChat(chat);
    if (isMobile) {
      setIsSheetOpen(false);
    }
     if (pubnub && currentUser) {
      // Resetar contagem de mensagens não lidas
      adjustUnreadCount(chat.id);
    }
  };

  const handleAddChannel = async (name: string, description: string) => {
    if (!pubnub || !currentUser) return;
    const channelId = `channel.${name.toLowerCase().replace(/\s+/g, '-')}.${Date.now()}`;
    try {
        await pubnub.objects.setChannelMetadata({
            channel: channelId,
            data: {
                name: name,
                description: description,
                custom: {
                    owner: currentUser.uid,
                }
            }
        });

        await pubnub.objects.setMemberships({
            channels: [{ id: channelId }],
            uuid: currentUser.uid,
        });

        const newChannel: Channel = { id: channelId, name, description, type: 'channel' };
        setChannels(prev => [...prev, newChannel]);

        pubnub.subscribe({ channels: [channelId] });
        handleSelectChat(newChannel);
        toast({ title: 'Canal criado com sucesso!' });
    } catch (error) {
      console.error(error);
      toast({ variant: 'destructive', title: 'Erro ao criar canal.', description: 'Verifique se o nome já não está em uso.' });
    }
  };

  const handleAddDirectMessage = async (user: UserProfile) => {
     if (!currentUser || !pubnub || !user) return;

    // Cria um ID de canal consistente e privado entre dois utilizadores
    const dmChannelId = `dm.${[currentUser.uid, user.uid].sort().join('_')}`;

    // Adiciona ambos os utilizadores como membros do canal
    try {
        await pubnub.objects.setChannelMetadata({
            channel: dmChannelId,
            data: {
                // O nome do canal de DM não é tão importante, pois a UI mostrará o nome do outro utilizador
                name: `DM between ${currentUser.displayName} and ${user.displayName}`,
                custom: {
                    members: [
                        { uid: currentUser.uid, displayName: currentUser.displayName, email: currentUser.email, photoURL: currentUser.photoURL },
                        { uid: user.uid, displayName: user.displayName, email: user.email, photoURL: user.photoURL }
                    ]
                }
            }
        });
        
        // Adiciona o utilizador atual como membro
        await pubnub.objects.setMemberships({
            channels: [{ id: dmChannelId }],
            uuid: currentUser.uid,
        });

        // Adiciona o outro utilizador como membro
        await pubnub.objects.setMemberships({
            channels: [{ id: dmChannelId }],
            uuid: user.uid,
        });

        const newDM: Channel = {
            id: dmChannelId,
            type: 'dm',
            name: user.displayName || user.email || 'Conversa',
            avatar: user.photoURL,
        };

        if (!directMessages.find(dm => dm.id === dmChannelId)) {
            setDirectMessages(prev => [...prev, newDM]);
        }
        
        pubnub.subscribe({ channels: [dmChannelId] });
        handleSelectChat(newDM);
        toast({ title: `Conversa com ${newDM.name} iniciada!` });

    } catch (error) {
        console.error("Error creating DM channel:", error);
        toast({ variant: 'destructive', title: 'Erro ao iniciar conversa.' });
    }
  };


  const channelListComponent = (
    <ChannelList
      channels={channels}
      directMessages={directMessages}
      selectedChat={selectedChat}
      onSelectChat={handleSelectChat}
      onAddChannel={handleAddChannel}
      onAddDirectMessage={handleAddDirectMessage}
    />
  );
  
  if (!currentUser) {
    return null;
  }

  if (isMobile) {
     return (
       <div className="flex h-full border-t">
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetContent side="left" className="p-0 w-80">
              {channelListComponent}
            </SheetContent>
          </Sheet>
          
          <div className="flex-1 flex flex-col">
            {selectedChat ? (
              <ConversationWindow
                key={selectedChat.id}
                chat={selectedChat}
                onBack={() => {
                  setSelectedChat(null);
                  setIsSheetOpen(true);
                }}
              />
            ) : (
              <div className="flex flex-1 items-center justify-center text-center">
                <div className='flex flex-col items-center gap-4'>
                  <MessageSquare className="w-16 h-16 text-muted-foreground/50" />
                  <p className="text-muted-foreground">Selecione uma conversa para começar</p>
                  <Button onClick={() => setIsSheetOpen(true)}>
                    <Menu className="mr-2 h-4 w-4" />
                    Abrir Menu
                  </Button>
                </div>
              </div>
            )}
          </div>
       </div>
     );
  }

  return (
    <div className="flex h-full border-t">
      <div className="hidden md:flex flex-col w-80 border-r bg-card/50">
        {channelListComponent}
      </div>

      <div className="flex-1 flex flex-col">
        {selectedChat ? (
          <ConversationWindow key={selectedChat.id} chat={selectedChat} />
        ) : (
          <div className="flex flex-1 items-center justify-center text-muted-foreground">
             <div className='flex flex-col items-center gap-4'>
                <MessageSquare className="w-20 h-20 text-muted-foreground/50" />
                <p>Selecione ou crie uma conversa para começar</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

    