'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/hooks/use-toast';
import {
  getDatabase,
  ref,
  push,
  onValue,
  off,
  serverTimestamp,
  query as rtdbQuery,
  limitToLast,
  update,
} from 'firebase/database';
import { collection, query, where, getDocs, doc, getDoc, Firestore, setDoc } from 'firebase/firestore';
import type { UserProfile, ChatMessage as MessagePayload, Conversation } from '@/lib/types';
import { Loader2, MessageSquare, Send, Search as SearchIcon, Plus, Users } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { useConversations } from '@/hooks/use-conversations';


// --- Funções de Lógica de Dados ---

const getChannelName = (uid1: string, uid2: string) => {
  return [uid1, uid2].sort().join('_');
};

const searchUsers = async (
    db: Firestore, 
    searchTerm: string, 
    currentUserUid: string
): Promise<UserProfile[]> => {
    if (!searchTerm.trim()) return [];
    const term = searchTerm.trim().toLowerCase();

    const usersRef = collection(db, 'users');
    const q = query(usersRef, 
        where('searchName', '>=', term),
        where('searchName', '<=', term + '\uf8ff')
    );
    
    try {
        const querySnapshot = await getDocs(q);
        const userMap = new Map<string, UserProfile>();
        querySnapshot.forEach(doc => {
            userMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
        });
        userMap.delete(currentUserUid);
        return Array.from(userMap.values());
    } catch (error) {
        console.error("Erro ao procurar utilizadores:", error);
        return [];
    }
};

const createOrUpdateConversation = async (rtdb: any, currentUser: User, otherUser: UserProfile) => {
    const channelId = getChannelName(currentUser.uid, otherUser.uid);
    const conversationRef = ref(rtdb, `conversations/${currentUser.uid}/${channelId}`);

    const conversationData = {
        channelId: channelId,
        isGroup: false,
        members: {
            [currentUser.uid]: {
                uid: currentUser.uid,
                displayName: currentUser.displayName,
                photoURL: currentUser.photoURL,
                email: currentUser.email,
            },
            [otherUser.uid]: otherUser
        },
        displayName: otherUser.displayName,
        photoURL: otherUser.photoURL,
    };
    
    await setDoc(conversationRef as any, conversationData, { merge: true });
};


// --- Componentes da UI ---

const ConversationItem = ({ conversation, onClick, isSelected }: { conversation: Conversation; onClick: () => void; isSelected: boolean }) => (
    <button
        className={cn(
            "w-full text-left p-3 hover:bg-accent/80 transition-colors duration-150 flex items-center gap-3 rounded-lg",
            isSelected ? 'bg-accent' : ''
        )}
        onClick={onClick}
    >
        <Avatar className="h-9 w-9">
            <AvatarImage src={conversation.photoURL} alt={conversation.displayName} />
            <AvatarFallback><User className="w-4 h-4" /></AvatarFallback>
        </Avatar>
        <div className="flex-1 overflow-hidden">
            <p className="font-semibold text-sm text-foreground truncate">{conversation.displayName}</p>
            {conversation.lastMessage && <p className="text-xs text-muted-foreground truncate">{conversation.lastMessage}</p>}
        </div>
        {conversation.lastMessageTimestamp && (
            <span className="text-xs text-muted-foreground self-start">
                {new Date(conversation.lastMessageTimestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
        )}
    </button>
);


const SearchUserDialog = ({ onSelectUser }: { onSelectUser: (user: UserProfile) => void }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const { currentUser, db } = useAuth();
    const { toast } = useToast();

    useEffect(() => {
      const handler = setTimeout(() => {
          if (searchQuery && currentUser) {
              setIsSearching(true);
              searchUsers(db, searchQuery, currentUser!.uid)
                .then(setSearchResults)
                .catch(err => toast({ variant: 'destructive', title: 'Erro na busca', description: err.message }))
                .finally(() => setIsSearching(false));
          } else {
              setSearchResults([]);
          }
      }, 300);
      return () => clearTimeout(handler);
    }, [searchQuery, db, currentUser, toast]);

    const handleSelect = (user: UserProfile) => {
        onSelectUser(user);
        setIsOpen(false);
        setSearchQuery('');
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8"><Plus className="w-5 h-5"/></Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Iniciar Nova Conversa</DialogTitle>
                    <DialogDescription>Procure por um utilizador pelo nome ou e-mail para iniciar um chat individual.</DialogDescription>
                </DialogHeader>
                <div className="relative mt-4">
                    <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        type="text"
                        className="w-full pl-9"
                        placeholder="Buscar por nome ou e-mail..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
                     {isSearching ? (
                        <div className="flex justify-center items-center h-full"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                     ) : searchResults.map(user => (
                        <button key={user.uid} onClick={() => handleSelect(user)} className="w-full text-left p-3 hover:bg-accent transition-colors duration-150 flex items-center gap-3 rounded-lg">
                           <Avatar><AvatarImage src={user.photoURL} /><AvatarFallback><User/></AvatarFallback></Avatar>
                           <div>
                               <p className="font-semibold text-foreground">{user.displayName}</p>
                               <p className="text-xs text-muted-foreground">{user.email}</p>
                           </div>
                        </button>
                    ))}
                    {searchResults.length === 0 && searchQuery && !isSearching && (
                         <p className="text-center text-sm text-muted-foreground py-4">Nenhum utilizador encontrado.</p>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

const ChatMessage = ({ message, isMine }: { message: MessagePayload, isMine: boolean }) => {
    const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '...';

    return (
        <div key={message.id || message.timestamp} className={`flex ${isMine ? 'justify-end' : 'justify-start'} mb-3`}>
            <div className={cn('max-w-xs sm:max-w-md px-4 py-2 rounded-2xl shadow-md', isMine ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-card text-card-foreground rounded-tl-none')}>
                {!isMine && (
                    <div className="font-semibold text-sm mb-1 text-primary">{message.senderName}</div>
                )}
                <p className="text-sm break-words">{message.text}</p>
                <span className={cn('block text-xs mt-1 text-right', isMine ? 'text-primary-foreground/70' : 'text-muted-foreground')}>{time}</span>
            </div>
        </div>
    );
};


// --- Componente Principal da Página ---

export default function ChatPage() {
  const { currentUser, db, rtdb, loading: authLoading } = useAuth();
  const { conversations, isLoading: isLoadingConversations } = useConversations();
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<MessagePayload[]>([]);
  const [newMessage, setNewMessage] = useState('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesListenerRef = useRef<any>(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });

  useEffect(() => { scrollToBottom(); }, [messages]);
  
  const handleSelectConversation = useCallback((conversation: Conversation) => {
    if (!rtdb || !currentUser?.uid) return;

    if (messagesListenerRef.current) {
        off(messagesListenerRef.current.ref, 'value', messagesListenerRef.current.callback);
    }
    
    setSelectedConversation(conversation);
    setMessages([]);

    const messagesQuery = rtdbQuery(ref(rtdb, `chats/${conversation.channelId}/messages`), limitToLast(50));
    
    const callback = onValue(messagesQuery, (snapshot) => {
      const data = snapshot.val();
      const loadedMessages: MessagePayload[] = data 
          ? Object.keys(data).map(key => ({ id: key, ...data[key] })).sort((a, b) => a.timestamp - b.timestamp)
          : [];
      setMessages(loadedMessages);
    });
    
    messagesListenerRef.current = { ref: messagesQuery, callback };

  }, [rtdb, currentUser]);

  const handleSelectUser = async (user: UserProfile) => {
    if (!rtdb || !currentUser) return;
    const channelId = getChannelName(currentUser.uid, user.uid);
    const conversation: Conversation = {
        channelId,
        isGroup: false,
        displayName: user.displayName || 'Utilizador',
        photoURL: user.photoURL,
        members: {
            [currentUser.uid]: {
                uid: currentUser.uid,
                email: currentUser.email!,
                displayName: currentUser.displayName!,
                photoURL: currentUser.photoURL!,
            },
            [user.uid]: user
        }
    };
    setSelectedConversation(conversation);
    // Persist this conversation so it shows up in the list next time
    await createOrUpdateConversation(rtdb, currentUser, user);
    handleSelectConversation(conversation);
  };


  useEffect(() => {
    return () => {
      if (messagesListenerRef.current) {
        off(messagesListenerRef.current.ref, 'value', messagesListenerRef.current.callback);
      }
    };
  }, []);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtdb || !selectedConversation || !newMessage.trim() || !currentUser) return;

    try {
      const channelId = selectedConversation.channelId;
      const messagesRef = ref(rtdb, `chats/${channelId}/messages`);
      
      const messagePayload = {
        text: newMessage.trim(),
        senderId: currentUser.uid,
        senderName: currentUser.displayName || `Utilizador ${currentUser.uid.substring(0, 4)}`,
        timestamp: serverTimestamp(),
      };
      
      await push(messagesRef, messagePayload);

      // Update conversation metadata
      const conversationRefUser = ref(rtdb, `conversations/${currentUser.uid}/${channelId}`);
      update(conversationRefUser, {
          lastMessage: newMessage.trim(),
          lastMessageTimestamp: serverTimestamp(),
      });
      // Also update for the other user(s)
      Object.keys(selectedConversation.members).forEach(memberId => {
          if (memberId !== currentUser.uid) {
              const conversationRefOther = ref(rtdb, `conversations/${memberId}/${channelId}`);
              update(conversationRefOther, {
                  lastMessage: newMessage.trim(),
                  lastMessageTimestamp: serverTimestamp(),
              });
          }
      });


      setNewMessage('');
    } catch (e: any) {
      console.error("Erro ao enviar mensagem RTDB:", e);
    }
  };
  
  if (authLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
    );
  }

  return (
    <div className="flex h-full font-sans bg-background">
      <aside className="hidden lg:flex lg:flex-col lg:w-1/3 xl:w-1/4 border-r border-border bg-card/50">
        <header className="p-4 border-b border-border flex justify-between items-center">
            <div className="flex items-center gap-2">
                <MessageSquare className="text-primary"/>
                <h2 className="text-xl font-bold text-foreground">
                    Conversas
                </h2>
            </div>
            <div className="flex items-center">
                <SearchUserDialog onSelectUser={handleSelectUser} />
                <Button variant="ghost" size="icon" className="h-8 w-8"><Users className="w-5 h-5"/></Button>
            </div>
        </header>
        
        <div className="flex-1 overflow-y-auto p-2">
          {isLoadingConversations ? (
             <div className="flex justify-center items-center h-full"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ): conversations.length > 0 ? (
            <div className="space-y-1">
                {conversations.map(convo => (
                  <ConversationItem
                    key={convo.channelId}
                    conversation={convo}
                    onClick={() => handleSelectConversation(convo)}
                    isSelected={selectedConversation?.channelId === convo.channelId}
                  />
                ))}
            </div>
          ) : (
             <div className="p-4 text-center text-sm text-muted-foreground">
                Inicie uma nova conversa para a ver aqui.
             </div>
          )}
        </div>
      </aside>

      <main className="flex flex-col flex-1 h-full bg-background">
        {selectedConversation ? (
          <>
            <header className="p-4 bg-card border-b border-border shadow-sm flex items-center gap-3">
              <Avatar>
                <AvatarImage src={selectedConversation.photoURL} alt={selectedConversation.displayName} />
                <AvatarFallback><User className="w-4 h-4" /></AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-lg font-bold text-card-foreground">{selectedConversation.displayName}</h2>
                <p className="text-xs text-green-500">Online</p>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
              {messages.map(msg => <ChatMessage key={msg.id} message={msg} isMine={msg.senderId === currentUser?.uid} />)}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMessage} className="p-4 bg-card border-t border-border">
              <div className="flex space-x-3">
                <Input
                  type="text"
                  className="flex-1 bg-background"
                  placeholder="Escreva sua mensagem aqui..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  disabled={!selectedConversation || !rtdb}
                />
                <Button
                  type="submit"
                  size="icon"
                  className="bg-primary text-primary-foreground rounded-full hover:bg-primary/90 disabled:opacity-50"
                  disabled={!selectedConversation || !newMessage.trim() || !rtdb}
                >
                  <Send className="w-5 h-5"/>
                </Button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 p-6 text-muted-foreground">
            <MessageSquare className="w-16 h-16 mb-4" />
            <p className="text-xl font-semibold">Selecione uma conversa para começar.</p>
            <p className="text-sm mt-2">Ou inicie uma nova conversa utilizando o botão '+' na barra lateral.</p>
          </div>
        )}
      </main>
    </div>
  );
};
