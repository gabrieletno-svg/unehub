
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


export default function ChatPage() {
  const pubnub = usePubNub();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [directMessages, setDirectMessages] = useState<Channel[]>([]);
  const [selectedChat, setSelectedChat] = useState<Channel | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  
  const isMobile = useIsMobile();
  const { currentUser } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!pubnub || !currentUser) return;

    // Prefixo para garantir que os canais de DM sejam únicos para a aplicação
    const dmChannelPrefix = `dm.${currentUser.uid.substring(0, 5)}`;

    const fetchChannels = async () => {
      try {
        const result = await pubnub.channelGroups.listChannels({
          channelGroup: 'public_channels'
        });
        const appChannels = result.channels.map(ch => ({
            id: ch,
            name: ch.replace(/^channel\./, ''),
            type: 'channel' as const
        }));
        setChannels(appChannels);
        
        // Subscribe to public channels
        pubnub.subscribe({ channels: result.channels });

      } catch (e) {
        console.error("Error fetching public channels:", e);
      }
    };
    
    const fetchDMs = async () => {
        try {
            // PubNub não tem uma forma direta de "listar" canais com base em membros.
            // A lógica de DMs é tipicamente gerida pela UI e estado.
            // Aqui vamos simular a busca, mas na prática, os canais de DM seriam adicionados
            // conforme o utilizador interage com outros.
            // Para este exemplo, vamos assumir que o utilizador já está inscrito em alguns DMs
            // ou que eles são criados dinamicamente.
        } catch (e) {
            console.error("Error fetching DMs:", e);
        }
    }


    fetchChannels();
    fetchDMs();

    const listener = {
      message: (messageEvent: any) => {
          // Lógica de atualização de unreadCount, etc. será movida para o hook useChatNotifications
      },
      presence: (presenceEvent: any) => {
        // Atualizar status online
      }
    };
    
    pubnub.addListener(listener);

    return () => {
      pubnub.removeListener(listener);
      pubnub.unsubscribeAll();
    };

  }, [pubnub, currentUser]);
  
  const handleSelectChat = async (chat: Channel) => {
    setSelectedChat(chat);
    if (isMobile) {
      setIsSheetOpen(false);
    }
     if (pubnub && currentUser) {
      // Resetar contagem de mensagens não lidas
       await pubnub.resetUnreadMessageCount({ channel: chat.id });
    }
  };

  const handleAddChannel = async (name: string) => {
    if (!pubnub) return;
    const channelName = `channel.${name}`;
    try {
        await pubnub.channelGroups.addChannels({
            channels: [channelName],
            channelGroup: 'public_channels'
        });

        // Adicionar o canal à lista localmente para atualização da UI
        setChannels(prev => [...prev, { id: channelName, name, type: 'channel' }]);

        pubnub.subscribe({ channels: [channelName] });
        toast({ title: 'Canal criado com sucesso!' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Erro ao criar canal.' });
    }
  };

  const handleAddDirectMessage = async (user: UserProfile) => {
     if (!currentUser || !pubnub) return;

    // Cria um ID de canal consistente entre dois utilizadores
    const dmChannelId = [currentUser.uid, user.uid].sort().join('_');
    const channelId = `dm.${dmChannelId}`;

    const newDM: Channel = {
      id: channelId,
      uid: channelId,
      type: 'dm',
      name: user.displayName || user.email,
      avatar: user.photoURL,
      members: [currentUser.uid, user.uid],
    };

    // Adiciona à lista local e seleciona
    if (!directMessages.find(dm => dm.id === channelId)) {
        setDirectMessages(prev => [...prev, newDM]);
    }

    pubnub.subscribe({ channels: [channelId] });
    handleSelectChat(newDM);
    toast({ title: `Conversa com ${user.displayName || user.email} iniciada!` });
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
