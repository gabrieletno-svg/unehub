'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Paperclip, Send, Users, ArrowLeft, Loader2 } from 'lucide-react';
import type { Channel, ChatMessage } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useIsMobile } from '@/hooks/use-mobile';
import { db } from '@/lib/firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, getDoc } from 'firebase/firestore';


interface ConversationWindowProps {
  chat: Channel;
  onBack?: () => void;
}

export function ConversationWindow({ chat, onBack }: ConversationWindowProps) {
  const { currentUser } = useAuth();
  const isMobile = useIsMobile();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const scrollViewportRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    if (!chat.id) {
        setIsLoading(false);
        return;
    };

    const collectionName = chat.type === 'channel' ? `channels/${chat.id}/messages` : `directMessages/${chat.id}/messages`;
    
    const messagesQuery = query(collection(db, collectionName), orderBy('timestamp', 'asc'));
    
    const unsubscribe = onSnapshot(messagesQuery, async (snapshot) => {
        const newMessages: ChatMessage[] = await Promise.all(snapshot.docs.map(async (docData) => {
            const data = docData.data();
            let senderName = data.senderName;
            let senderAvatar = data.senderAvatar;

            // Cache for user data to avoid repeated Firestore reads
            if (!senderName || !senderAvatar) {
                const userDoc = await getDoc(doc(db, 'users', data.senderId));
                if(userDoc.exists()) {
                    senderName = userDoc.data().displayName || userDoc.data().email;
                    senderAvatar = userDoc.data().photoURL;
                }
            }
            return {
                id: docData.id,
                ...data,
                senderName,
                senderAvatar
            } as ChatMessage;
        }));
        
        setMessages(newMessages);
        setIsLoading(false);
    }, (error) => {
        console.error(error);
        setIsLoading(false);
    });

    return () => unsubscribe();
  }, [chat.id, chat.type]);

  useEffect(() => {
    // Scroll to bottom when messages change
    if (scrollViewportRef.current) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !currentUser) return;

    const collectionName = chat.type === 'channel' ? `channels/${chat.id}/messages` : `directMessages/${chat.id}/messages`;
    
    await addDoc(collection(db, collectionName), {
      text: newMessage,
      senderId: currentUser.uid,
      senderName: currentUser.displayName,
      senderAvatar: currentUser.photoURL,
      timestamp: serverTimestamp(),
    });
    
    setNewMessage('');
  };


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
      <ScrollArea className="flex-1 p-4" viewportRef={scrollViewportRef}>
        <div className="space-y-6">
          {isLoading ? (
              <div className="flex justify-center items-center h-full">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
          ) : messages.length === 0 ? (
              <div className="text-center text-muted-foreground mt-10">
                  <p>Ainda não há mensagens.</p>
                  <p>Seja o primeiro a dizer olá!</p>
              </div>
          ) : (
            messages.map((message) => {
                const isCurrentUser = message.senderId === currentUser?.uid;
                return (
                <div
                    key={message.id}
                    className={cn('flex items-end gap-3', isCurrentUser && 'flex-row-reverse')}
                >
                    <Avatar className="h-8 w-8">
                    <AvatarImage src={message.senderAvatar} alt={message.senderName} />
                    <AvatarFallback>{message.senderName?.charAt(0) || 'U'}</AvatarFallback>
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
                        <p className="text-xs font-bold text-primary/80 mb-1">{message.senderName}</p>
                        )}
                        <p className="text-sm">{message.text}</p>
                    </div>
                    <span className={cn("mt-1 text-xs text-muted-foreground", isCurrentUser ? "text-right" : "text-left")}>
                        {message.timestamp?.toDate().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) || 'Enviando...'}
                    </span>
                    </div>
                </div>
                );
            })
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
            <Button variant="ghost" size="icon" onClick={handleSendMessage}>
              <Send className="h-5 w-5 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
