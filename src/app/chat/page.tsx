
'use client';

import React, { useState } from 'react';
import { ChannelList, type Channel } from '@/components/chat/channel-list';
import { ConversationWindow } from '@/components/chat/conversation-window';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';


// Mock data for demonstration
const channels: Channel[] = [
  { id: '1', type: 'channel', name: 'Desenvolvimento', unread: 3 },
  { id: '2', type: 'channel', name: 'Marketing', unread: 0 },
  { id: '3', type: 'channel', name: 'Design', unread: 1 },
  { id: '4', type: 'channel', name: 'Vendas', unread: 0 },
];

const directMessages: Channel[] = [
  { id: '5', type: 'dm', name: 'Alice', unread: 1, online: true, avatar: '/avatars/01.png' },
  { id: '6', type: 'dm', name: 'Bob', unread: 0, online: false, avatar: '/avatars/02.png' },
  { id: '7', type: 'dm', name: 'Charlie', unread: 0, online: true, avatar: '/avatars/03.png' },
];

export default function ChatPage() {
  const [selectedChat, setSelectedChat] = useState<Channel | null>(channels[0]);
  const isMobile = useIsMobile();

  const handleSelectChat = (chat: Channel) => {
    setSelectedChat(chat);
  };

  const channelListComponent = (
    <ChannelList
      channels={channels}
      directMessages={directMessages}
      selectedChat={selectedChat}
      onSelectChat={handleSelectChat}
    />
  );
  
  if (isMobile) {
     return (
       <div className="flex h-full">
         {!selectedChat ? (
            <div className="flex-1">
              {channelListComponent}
            </div>
         ) : (
           <div className="flex-1">
              <ConversationWindow
                chat={selectedChat}
                onBack={() => setSelectedChat(null)}
              />
           </div>
         )}
       </div>
     );
  }

  return (
    <div className="flex h-full border-t">
      {/* Coluna 2: Canais & DMs */}
      <div className="hidden md:flex flex-col w-80 border-r bg-card/50">
        {channelListComponent}
      </div>

      {/* Coluna 3: Janela de Conversa */}
      <div className="flex-1 flex flex-col">
        {selectedChat ? (
          <ConversationWindow chat={selectedChat} />
        ) : (
          <div className="flex flex-1 items-center justify-center text-muted-foreground">
            <p>Selecione uma conversa para começar</p>
          </div>
        )}
      </div>
    </div>
  );
}
