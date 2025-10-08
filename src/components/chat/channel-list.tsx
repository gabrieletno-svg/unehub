
'use client';

import React, { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Search, Hash, PlusCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { Channel, UserProfile } from '@/lib/types';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/auth-context';
import { useChatNotifications } from '@/hooks/use-chat-notifications';
import { Loader2 } from 'lucide-react';

interface ChannelListProps {
  channels: Channel[];
  directMessages: Channel[];
  selectedChat: Channel | null;
  onSelectChat: (chat: Channel) => void;
  onAddChannel: (name: string, description: string) => void;
  onAddDirectMessage: (user: UserProfile) => void;
}

const AddDMDialog = ({ onAddDirectMessage }: { onAddDirectMessage: (user: UserProfile) => void; }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const { toast } = useToast();
    const { currentUser, db } = useAuth();

    const handleSearch = async () => {
        if (!currentUser || !db || !searchTerm.trim()) {
            setSearchResults([]);
            return;
        };
        setIsLoading(true);
        try {
            const term = searchTerm.trim();
            
            // Firestore does not support 'OR' queries on different fields easily.
            // We will perform two separate queries and merge the results.
            const emailQuery = query(collection(db, 'users'), where('email', '==', term));
            const nameQuery = query(collection(db, 'users'), where('displayName', '==', term));

            const [emailSnapshot, nameSnapshot] = await Promise.all([
                getDocs(emailQuery),
                getDocs(nameQuery),
            ]);

            const usersMap = new Map<string, UserProfile>();

            // Add results from email query
            emailSnapshot.forEach(doc => {
                // Don't add the current user to the search results
                if(doc.id !== currentUser.uid) {
                  usersMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
                }
            });

            // Add results from name query
            nameSnapshot.forEach(doc => {
                // Don't add the current user to the search results
                if(doc.id !== currentUser.uid) {
                  usersMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
                }
            });

            const users = Array.from(usersMap.values());
            
            if (users.length === 0) {
                toast({ variant: 'default', title: 'Nenhum utilizador encontrado.' });
            }
            setSearchResults(users);
        } catch (error) {
            console.error("Error searching for user:", error);
            toast({ variant: 'destructive', title: 'Erro ao procurar utilizador.' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectUser = (user: UserProfile) => {
        onAddDirectMessage(user);
        setIsOpen(false);
        setSearchTerm('');
        setSearchResults([]);
    }

    return (
        <Dialog open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) {
                setSearchTerm('');
                setSearchResults([]);
            }
        }}>
            <DialogTrigger asChild>
                 <Button variant="ghost" size="icon" className="h-6 w-6">
                    <PlusCircle className="h-4 w-4 text-muted-foreground" />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Nova Conversa</DialogTitle>
                    <DialogDescription>Procure por um utilizador pelo e-mail ou nome.</DialogDescription>
                </DialogHeader>
                <div className="flex gap-2 mt-4">
                    <Input 
                        placeholder="email@exemplo.com ou Nome"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    />
                    <Button onClick={handleSearch} disabled={isLoading}>
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin"/> : 'Procurar'}
                    </Button>
                </div>
                <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
                    {searchResults.map(user => (
                        <div key={user.uid} onClick={() => handleSelectUser(user)} className="flex items-center gap-3 p-2 rounded-md hover:bg-accent cursor-pointer">
                            <Avatar className="h-9 w-9">
                                <AvatarImage src={user.photoURL || undefined} />
                                <AvatarFallback>{user.displayName?.[0] || user.email[0]}</AvatarFallback>
                            </Avatar>
                            <div>
                                <p className="font-semibold">{user.displayName || user.email}</p>
                                <p className="text-sm text-muted-foreground">{user.email}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    );
};


const AddChannelDialog = ({ onAddChannel }: { onAddChannel: (name: string, description: string) => void }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');

    const handleAdd = () => {
        if (name.trim()) {
            onAddChannel(name.trim(), description.trim());
            setIsOpen(false);
            setName('');
            setDescription('');
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) {
                setName('');
                setDescription('');
            }
        }}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                    <PlusCircle className="h-4 w-4 text-muted-foreground" />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Novo Canal de Setor</DialogTitle>
                    <DialogDescription>Crie um novo canal para discussões em grupo.</DialogDescription>
                </DialogHeader>
                <div className="mt-4 space-y-4">
                    <div>
                        <Label htmlFor="channel-name">Nome do Canal</Label>
                        <Input 
                            id="channel-name" 
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Ex: marketing-campanha-x"
                        />
                    </div>
                     <div>
                        <Label htmlFor="channel-desc">Descrição (Opcional)</Label>
                        <Input 
                            id="channel-desc" 
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Ex: Discussões sobre a campanha de Natal"
                        />
                    </div>
                </div>
                <DialogFooter className="mt-4">
                    <Button onClick={handleAdd}>Criar Canal</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function ChannelList({ channels, directMessages, selectedChat, onSelectChat, onAddChannel, onAddDirectMessage }: ChannelListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const { unreadCounts } = useChatNotifications();

  const filterItems = (items: Channel[]) =>
    items.filter((item) => item.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const ListItem = ({ item }: { item: Channel }) => {
    const unreadCount = unreadCounts[item.id] || 0;
    
    return (
      <button
        onClick={() => onSelectChat(item)}
        className={cn(
          'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors',
          selectedChat?.id === item.id ? 'bg-primary/20 text-primary-foreground' : 'hover:bg-accent/80'
        )}
      >
        {item.type === 'channel' ? (
          <Hash className="h-5 w-5 text-muted-foreground" />
        ) : (
          <div className="relative">
            <Avatar className="h-8 w-8">
              <AvatarImage src={item.avatar} alt={item.name} />
              <AvatarFallback>{item.name?.charAt(0)?.toUpperCase() || '?'}</AvatarFallback>
            </Avatar>
          </div>
        )}
        <span className="flex-1 truncate font-medium">{item.name}</span>
        {unreadCount > 0 && (
          <Badge className="flex h-5 w-5 items-center justify-center rounded-full bg-primary p-0 text-xs text-primary-foreground">
            {unreadCount > 9 ? '9+' : unreadCount}
          </Badge>
        )}
      </button>
    );
  };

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
            <div className="flex justify-between items-center mb-2 px-3">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground">
                Canais de Setor
                </h3>
                <AddChannelDialog onAddChannel={onAddChannel} />
            </div>
            <div className="space-y-1">
              {filterItems(channels).map((channel) => (
                <ListItem key={channel.id} item={channel} />
              ))}
            </div>
          </div>

          {/* Mensagens Diretas */}
          <div>
            <div className="flex justify-between items-center mb-2 px-3">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground">
                Mensagens Diretas
                </h3>
                <AddDMDialog onAddDirectMessage={onAddDirectMessage} />
            </div>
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
