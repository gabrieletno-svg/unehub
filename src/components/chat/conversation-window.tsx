
'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Paperclip, Send, Users, ArrowLeft, Loader2, Trash2 } from 'lucide-react';
import type { Channel, ChatMessage as MessageType } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useIsMobile } from '@/hooks/use-mobile';
import { 
    collection, 
    query, 
    orderBy, 
    onSnapshot, 
    addDoc, 
    serverTimestamp, 
    doc, 
    getDoc, 
    writeBatch,
    updateDoc,
    deleteDoc
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';


interface ConversationWindowProps {
  chat: Channel;
  onBack?: () => void;
}

const MemoizedMessage = React.memo(({ message, isCurrentUser, chat, onDelete }: { message: MessageType, isCurrentUser: boolean, chat: Channel, onDelete: (id: string) => void }) => {
    return (
        <div className={cn('flex items-end gap-3 group', isCurrentUser && 'flex-row-reverse')}>
            <Avatar className="h-8 w-8">
                <AvatarImage src={message.senderAvatar} alt={message.senderName} />
                <AvatarFallback>{message.senderName?.charAt(0) || 'U'}</AvatarFallback>
            </Avatar>
            <div className="flex items-end gap-2">
                <div
                    className={cn(
                        'max-w-xs rounded-xl px-4 py-2 md:max-w-md break-words',
                        isCurrentUser
                            ? 'rounded-br-none bg-primary text-primary-foreground'
                            : 'rounded-bl-none bg-card text-card-foreground'
                    )}
                >
                    {chat.type === 'channel' && !isCurrentUser && (
                        <p className="text-xs font-bold text-primary/80 mb-1">{message.senderName}</p>
                    )}
                    <p className="text-sm whitespace-pre-wrap">{message.text}</p>
                </div>
                 {isCurrentUser && (
                    <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100" onClick={() => onDelete(message.id)}>
                        <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive"/>
                    </Button>
                 )}
            </div>
        </div>
    );
});
MemoizedMessage.displayName = 'MemoizedMessage';

export function ConversationWindow({ chat, onBack }: ConversationWindowProps) {
  const { currentUser, db } = useAuth();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const scrollViewportRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    if (!chat.id || !db) {
        setIsLoading(false);
        return;
    };

    setIsLoading(true);
    const collectionName = chat.type === 'channel' ? `channels/${chat.id}/messages` : `directMessages/${chat.id}/messages`;
    const messagesQuery = query(collection(db, collectionName), orderBy('timestamp', 'asc'));
    
    const unsubscribe = onSnapshot(messagesQuery, async (snapshot) => {
        const newMessages: MessageType[] = await Promise.all(snapshot.docs.map(async (docData) => {
            const data = docData.data();
            let senderName = data.senderName;
            let senderAvatar = data.senderAvatar;

            if ((!senderName || !senderAvatar) && db) {
                try {
                    const userDoc = await getDoc(doc(db, 'users', data.senderId));
                    if(userDoc.exists()) {
                        senderName = userDoc.data().displayName || userDoc.data().email;
                        senderAvatar = userDoc.data().photoURL;
                    }
                } catch(e) {
                    console.error("Error fetching sender details:", e);
                    senderName = "Utilizador desconhecido"
                }
            }
            return {
                id: docData.id,
                ...data,
                senderName,
                senderAvatar
            } as MessageType;
        }));
        
        setMessages(newMessages);
        setIsLoading(false);
    }, (error) => {
        console.error("Error fetching messages:", error);
        toast({ variant: 'destructive', title: 'Erro ao carregar mensagens.' });
        setIsLoading(false);
    });

    return () => unsubscribe();
  }, [chat.id, chat.type, db, toast]);

  useEffect(() => {
    if (scrollViewportRef.current) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !currentUser || !db) return;

    const collectionName = chat.type === 'channel' ? `channels/${chat.id}/messages` : `directMessages/${chat.id}/messages`;
    const chatRef = doc(db, chat.type === 'channel' ? 'channels' : 'directMessages', chat.id);
    
    const messageData = {
      text: newMessage,
      senderId: currentUser.uid,
      senderName: currentUser.displayName || currentUser.email,
      senderAvatar: currentUser.photoURL,
      timestamp: serverTimestamp(),
    };
    
    // Increment unread count for other members
    const unreadCountUpdates: {[key: string]: any} = {};
    chat.members?.forEach(memberId => {
        if (memberId !== currentUser.uid) {
            unreadCountUpdates[`unreadCount.${memberId}`] = (chat.unreadCount?.[memberId] || 0) + 1;
        }
    });

    const batch = writeBatch(db);
    batch.set(doc(collection(db, collectionName)), messageData);
    batch.update(chatRef, { 
        ...unreadCountUpdates,
        lastMessage: {
            text: newMessage,
            timestamp: serverTimestamp()
        }
    });

    await batch.commit();
    setNewMessage('');
  };
  
  const handleDeleteMessage = async (messageId: string) => {
      if (!db || !chat.id) return;
      if (!confirm("Tem a certeza que quer apagar esta mensagem?")) return;

      const collectionName = chat.type === 'channel' ? `channels/${chat.id}/messages` : `directMessages/${chat.id}/messages`;
      const messageRef = doc(db, collectionName, messageId);

      try {
          await deleteDoc(messageRef);
          toast({ title: "Mensagem apagada." });
      } catch (error) {
          console.error("Error deleting message:", error);
          toast({ variant: 'destructive', title: "Erro ao apagar mensagem." });
      }
  }

  const memoizedMessages = useMemo(() => messages.map((message) => {
    const isCurrentUser = message.senderId === currentUser?.uid;
    return <MemoizedMessage key={message.id} message={message} isCurrentUser={isCurrentUser} chat={chat} onDelete={handleDeleteMessage} />;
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
        <div className="space-y-4">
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
              <Send className="h-5 w-5 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
