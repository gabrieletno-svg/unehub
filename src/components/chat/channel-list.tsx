'use client';

import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Search, Hash } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Channel = {
  id: string;
  type: 'channel' | 'dm';
  name: string;
  unread: number;
  online?: boolean;
  avatar?: string;
};

interface ChannelListProps {
  channels: Channel[];
  directMessages: Channel[];
  selectedChat: Channel | null;
  onSelectChat: (chat: Channel) => void;
}

export function ChannelList({ channels, directMessages, selectedChat, onSelectChat }: ChannelListProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const filterItems = (items: Channel[]) =>
    items.filter((item) => item.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const ListItem = ({ item }: { item: Channel }) => (
    <button
      onClick={() => onSelectChat(item)}
      className={cn(
        'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors',
        selectedChat?.id === item.id ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/80'
      )}
    >
      {item.type === 'channel' ? (
        <Hash className="h-5 w-5 text-muted-foreground" />
      ) : (
        <div className="relative">
          <Avatar className="h-8 w-8">
            <AvatarImage src={item.avatar} alt={item.name} />
            <AvatarFallback>{item.name.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          {item.online && (
            <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-green-500 ring-2 ring-card" />
          )}
        </div>
      )}
      <span className="flex-1 truncate font-medium">{item.name}</span>
      {item.unread > 0 && (
        <Badge className="flex h-5 w-5 items-center justify-center rounded-full bg-primary p-0 text-xs text-primary-foreground">
          {item.unread}
        </Badge>
      )}
    </button>
  );

  return (
    <div className="flex h-full flex-col">
      {/* Search Bar */}
      <div className="p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar canais ou DMs..."
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Lists */}
      <ScrollArea className="flex-1">
        <div className="space-y-4 p-2">
          {/* Canais de Setor */}
          <div>
            <h3 className="mb-2 px-3 text-xs font-semibold uppercase text-muted-foreground">
              Canais de Setor
            </h3>
            <div className="space-y-1">
              {filterItems(channels).map((channel) => (
                <ListItem key={channel.id} item={channel} />
              ))}
            </div>
          </div>

          {/* Mensagens Diretas */}
          <div>
            <h3 className="mb-2 px-3 text-xs font-semibold uppercase text-muted-foreground">
              Mensagens Diretas
            </h3>
            <div className="space-y-1">
              {filterItems(directMessages).map((dm) => (
                <ListItem key={dm.id} item={dm} />
              ))}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
