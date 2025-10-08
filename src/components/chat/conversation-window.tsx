
'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Paperclip, Send, Users, ArrowLeft, Loader2, Trash2, Settings, Copy } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { Channel, ChatMessage as MessageType } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useIsMobile } from '@/hooks/use-mobile';
import { usePubNub } from 'pubnub-react';
import { useToast } from '@/hooks/use-toast';


interface ConversationWindowProps {
  chat: Channel;
  onBack?: () => void;
}

const MemoizedMessage = React.memo(({ message, isCurrentUser, chat, onDelete, onCopy }: { message: MessageType, isCurrentUser: boolean, chat: Channel, onDelete: (timetoken: string) => void, onCopy: (text: string) => void }) => {
    const senderName = message.message.senderName;
    const senderAvatar = message.message.senderAvatar;

    return (
        <div className={cn('flex items-end gap-3 group', isCurrentUser && 'flex-row-reverse')}>
            <Avatar className="h-8 w-8">
                <AvatarImage src={senderAvatar} alt={senderName} />
                <AvatarFallback>{senderName?.charAt(0)?.toUpperCase() || 'U'}</AvatarFallback>
            </Avatar>
            <div className={cn("flex items-center gap-2", isCurrentUser && 'flex-row-reverse')}>
                <div
                    className={cn(
                        'max-w-xs rounded-xl px-4 py-2 md:max-w-md break-words',
                        isCurrentUser
                            ? 'rounded-br-none bg-primary text-primary-foreground'
                            : 'rounded-bl-none bg-card text-card-foreground'
                    )}
                >
                    {chat.type === 'channel' && !isCurrentUser && (
                        <p className="text-xs font-bold text-primary mb-1">{senderName}</p>
                    )}
                    <p className="text-sm whitespace-pre-wrap">{message.message.text}</p>
                </div>
                 {isCurrentUser && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 shrink-0">
                              <Settings className="w-4 h-4 text-muted-foreground"/>
                          </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                          <DropdownMenuItem onClick={() => onCopy(message.message.text)}>
                              <Copy className="mr-2 h-4 w-4" />
                              <span>Copiar Texto</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onDelete(message.timetoken)} className="text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" />
                              <span>Apagar Mensagem</span>
                          </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                 )}
            </div>
        </div>
    );
});
MemoizedMessage.displayName = 'MemoizedMessage';

export function ConversationWindow({ chat, onBack }: ConversationWindowProps) {
  const { currentUser } = useAuth();
  const pubnub = usePubNub();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const scrollViewportRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    if (!pubnub || !chat.id) {
        setIsLoading(false);
        return;
    };

    setIsLoading(true);
    setMessages([]); // Limpa as mensagens ao trocar de chat

    const fetchHistory = async () => {
        try {
            const history = await pubnub.fetchMessages({
                channels: [chat.id],
                count: 100,
                includeMessageActions: true,
            });
            
            const channelHistory = history.channels[chat.id] || [];
            
            const visibleMessages = channelHistory.filter(m => !m.actions?.deleted?.some((a: any) => a.actionType === 'deleted'));

            setMessages(visibleMessages as MessageType[]);

        } catch (e) {
            console.error("Error fetching message history:", e);
            toast({ variant: 'destructive', title: 'Erro ao carregar histórico.' });
        } finally {
            setIsLoading(false);
        }
    };
    
    fetchHistory();
    
    const listener = {
      message: (messageEvent: any) => {
        if (messageEvent.channel === chat.id) {
          setMessages(prev => [...prev, messageEvent as MessageType]);
        }
      },
      messageAction: (maEvent: any) => {
          if (maEvent.channel === chat.id && maEvent.data.action.type === 'deleted') {
              setMessages(prev => prev.filter(m => m.timetoken !== maEvent.data.messageTimetoken));
          }
      },
    };

    pubnub.addListener(listener);
    pubnub.subscribe({ channels: [chat.id] });

    return () => {
        pubnub.removeListener(listener);
        pubnub.unsubscribe({ channels: [chat.id] });
    };
  }, [chat.id, pubnub, toast]);

  useEffect(() => {
    // Scroll to bottom on new message
    if (scrollViewportRef.current) {
      setTimeout(() => {
        scrollViewportRef.current!.scrollTop = scrollViewportRef.current!.scrollHeight;
      }, 100);
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !currentUser || !pubnub) return;

    try {
        await pubnub.publish({
            channel: chat.id,
            message: {
                text: newMessage,
                senderName: currentUser.displayName || currentUser.email,
                senderAvatar: currentUser.photoURL,
            }
        });
        setNewMessage('');
    } catch(e) {
        console.error("Error sending message:", e);
        toast({ variant: 'destructive', title: 'Erro ao enviar mensagem.' });
    }
  };
  
  const handleDeleteMessage = useCallback(async (messageTimetoken: string) => {
      if (!pubnub || !chat.id || !currentUser?.uid) return;

      try {
          await pubnub.addMessageAction({
              channel: chat.id,
              messageTimetoken: messageTimetoken,
              action: {
                  type: 'deleted',
                  value: `deleted_by_${currentUser.uid}`
              }
          });
          // A UI é atualizada pelo listener de messageAction
          toast({ title: "Mensagem apagada." });
      } catch (error) {
          console.error("Error deleting message:", error);
          toast({ variant: 'destructive', title: "Erro ao apagar mensagem." });
      }
  }, [pubnub, chat.id, currentUser?.uid, toast]);

  const handleCopyMessage = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Texto copiado!" });
  };


  const memoizedMessages = useMemo(() => messages.map((message) => {
    const isCurrentUser = message.publisher === currentUser?.uid;
    return <MemoizedMessage key={message.timetoken} message={message} isCurrentUser={isCurrentUser} chat={chat} onDelete={handleDeleteMessage} onCopy={handleCopyMessage} />;
  }), [messages, currentUser?.uid, chat, handleDeleteMessage]);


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
              <AvatarFallback>{chat.name?.charAt(0)}</AvatarFallback>
            </Avatar>
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
              <span className="text-xl font-semibold text-muted-foreground">#</span>
            </div>
          )}
          <div className='max-w-[150px] md:max-w-xs'>
            <h2 className="text-lg font-semibold truncate">{chat.name}</h2>
            {chat.type === 'channel' && chat.description && <p className='text-xs text-muted-foreground truncate'>{chat.description}</p>}
          </div>
        </div>
        {chat.type === 'channel' && (
          <Button variant="ghost" size="icon">
            <Users className="h-5 w-5 text-muted-foreground" />
            <span className="sr-only">Ver Membros</span>
          </Button>
        )}
      </div>

      {/* Messages Area */}
      <ScrollArea className="flex-1 p-4" viewportRef={scrollViewportRef}>
        <div className="space-y-4">
          {isLoading ? (
              <div className="flex justify-center items-center h-full pt-20">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
          ) : messages.length === 0 ? (
              <div className="text-center text-muted-foreground mt-10">
                  <p>Ainda não há mensagens.</p>
                  <p>Seja o primeiro a dizer olá!</p>
              </div>
          ) : (
            memoizedMessages
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="border-t p-4">
        <div className="relative">
          <Input
            placeholder={`Conversar em ${chat.type === 'channel' ? '#' : ''}${chat.name}...`}
            className="pr-20"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => { if(e.key === 'Enter') handleSendMessage() }}
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-2">
            <Button variant="ghost" size="icon">
              <Paperclip className="h-5 w-5 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleSendMessage} disabled={!newMessage.trim()}>
              <Send className="h-5 w-5 text-primary" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
