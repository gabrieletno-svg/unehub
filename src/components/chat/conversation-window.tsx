'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Paperclip, Send, Users, ArrowLeft } from 'lucide-react';
import type { Channel } from './channel-list';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useIsMobile } from '@/hooks/use-mobile';


// Mock data for messages
const messages = [
  { id: '1', sender: 'Alice', text: 'Olá equipa, bom dia! Alguma atualização sobre o projeto Alpha?', timestamp: '10:00', avatar: '/avatars/01.png' },
  { id: '2', sender: 'You', text: 'Bom dia Alice! Estou a finalizar a minha parte. Devo submeter o PR até ao meio-dia.', timestamp: '10:01', avatar: '/avatars/02.png' },
  { id: '3', sender: 'Charlie', text: 'Perfeito! Eu revi o design ontem e está aprovado.', timestamp: '10:02', avatar: '/avatars/03.png' },
  { id: '4', sender: 'Alice', text: 'Ótimo trabalho, pessoal! 💪', timestamp: '10:03', avatar: '/avatars/01.png' },
];


interface ConversationWindowProps {
  chat: Channel;
  onBack?: () => void;
}

export function ConversationWindow({ chat, onBack }: ConversationWindowProps) {
  const { currentUser } = useAuth();
  const isMobile = useIsMobile();
  
  // A simple way to determine the current user for styling purposes
  const currentUsername = currentUser?.displayName?.split(' ')[0] || 'You';

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Header */}
      <div className="flex items-center justify-between border-b p-3">
        <div className="flex items-center gap-3">
          {isMobile && onBack && (
            <Button variant="ghost" size="icon" onClick={onBack}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          {chat.type === 'dm' ? (
            <Avatar className="h-9 w-9">
              <AvatarImage src={chat.avatar} alt={chat.name} />
              <AvatarFallback>{chat.name.charAt(0)}</AvatarFallback>
            </Avatar>
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
              <span className="text-xl font-semibold text-muted-foreground">#</span>
            </div>
          )}
          <h2 className="text-lg font-semibold">{chat.name}</h2>
        </div>
        {chat.type === 'channel' && (
          <Button variant="ghost" size="icon">
            <Users className="h-5 w-5 text-muted-foreground" />
            <span className="sr-only">Ver Membros</span>
          </Button>
        )}
      </div>

      {/* Messages Area */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-6">
          {messages.map((message) => {
            const isCurrentUser = message.sender === currentUsername || message.sender === 'You';
            return (
              <div
                key={message.id}
                className={cn('flex items-end gap-3', isCurrentUser && 'flex-row-reverse')}
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src={message.avatar} alt={message.sender} />
                  <AvatarFallback>{message.sender.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                  <div
                    className={cn(
                      'max-w-xs rounded-xl px-4 py-2 md:max-w-md',
                      isCurrentUser
                        ? 'rounded-br-none bg-primary text-primary-foreground'
                        : 'rounded-bl-none bg-card text-card-foreground'
                    )}
                  >
                    {chat.type === 'channel' && !isCurrentUser && (
                       <p className="text-xs font-bold text-primary/80 mb-1">{message.sender}</p>
                    )}
                    <p className="text-sm">{message.text}</p>
                  </div>
                  <span className={cn("mt-1 text-xs text-muted-foreground", isCurrentUser ? "text-right" : "text-left")}>
                    {message.timestamp}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="border-t p-4">
        <div className="relative">
          <Input
            placeholder={`Conversar em ${chat.type === 'channel' ? '#' : ''}${chat.name}...`}
            className="pr-20"
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-2">
            <Button variant="ghost" size="icon">
              <Paperclip className="h-5 w-5 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="icon">
              <Send className="h-5 w-5 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
