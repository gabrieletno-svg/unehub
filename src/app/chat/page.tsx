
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
  set,
} from 'firebase/database';
import { collection, query, where, getDocs, doc, type Firestore } from 'firebase/firestore';
import type { UserProfile, ChatMessage as MessagePayload, Conversation } from '@/lib/types';
import { Loader2, MessageSquare, Send, User as UserIcon, Users } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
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
    
    // Consulta dupla: uma para o 'searchName' e outra para o 'email'
    const nameQuery = query(usersRef, 
        where('searchName', '>=', term),
        where('searchName', '<=', term + '\uf8ff')
    );
    const emailQuery = query(usersRef, where('email', '==', term));
    
    try {
        const [nameSnapshot, emailSnapshot] = await Promise.all([
            getDocs(nameQuery),
            getDocs(emailQuery)
        ]);

        const userMap = new Map<string, UserProfile>();
        
        const processSnapshot = (snapshot: any) => {
            snapshot.forEach((doc: any) => {
                const userData = { uid: doc.id, ...doc.data() } as UserProfile;
                if (userData.uid !== currentUserUid && !userMap.has(userData.uid)) {
                    userMap.set(userData.uid, userData);
                }
            });
        };
        
        processSnapshot(nameSnapshot);
        processSnapshot(emailSnapshot);

        return Array.from(userMap.values());

    } catch (error) {
        console.error("Erro ao procurar utilizadores:", error);
        return [];
    }
};

const createOrUpdateConversation = async (rtdb: any, db: Firestore, currentUser: any, otherUser: UserProfile) => {
    const channelId = getChannelName(currentUser.uid, otherUser.uid);
    const now = serverTimestamp();

    const conversationRefUser = ref(rtdb, `conversations/${currentUser.uid}/${channelId}`);
    const conversationUserData = {
        channelId: channelId,
        isGroup: false,
        members: { [otherUser.uid]: true, [currentUser.uid]: true },
        displayName: otherUser.displayName,
        photoURL: otherUser.photoURL,
        lastMessageTimestamp: now,
    };
    await set(conversationRefUser, conversationUserData);

    const conversationRefOther = ref(rtdb, `conversations/${otherUser.uid}/${channelId}`);
    const conversationOtherData = {
        channelId: channelId,
        isGroup: false,
        members: { [otherUser.uid]: true, [currentUser.uid]: true },
        displayName: currentUser.displayName,
        photoURL: currentUser.photoURL,
        lastMessageTimestamp: now,
    };
    await set(conversationRefOther, conversationOtherData);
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
        <Avatar className="h-10 w-10">
            <AvatarImage src={conversation.photoURL} alt={conversation.displayName} />
            <AvatarFallback><UserIcon className="w-5 h-5" /></AvatarFallback>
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
          if (searchQuery && currentUser && db) {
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
        setSearchResults([]);
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" className="w-full justify-start text-sm font-medium text-muted-foreground hover:text-foreground">
                    <UserIcon className="mr-2 h-4 w-4" />
                    Iniciar Conversa
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Nova Conversa</DialogTitle>
                    <DialogDescription>Procure por um utilizador pelo e-mail ou nome.</DialogDescription>
                </DialogHeader>
                 <div className="flex w-full items-center space-x-2 mt-4">
                    <Input
                        type="text"
                        className="flex-1"
                        placeholder="nome@email.com ou Nome Completo"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                     <Button type="button" onClick={() => searchUsers(db!, searchQuery, currentUser!.uid)} disabled={isSearching}>
                        {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Procurar'}
                    </Button>
                </div>
                <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
                     {isSearching ? (
                        <div className="flex justify-center items-center h-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                     ) : searchResults.length > 0 ? searchResults.map(user => (
                        <button key={user.uid} onClick={() => handleSelect(user)} className="w-full text-left p-3 hover:bg-accent transition-colors duration-150 flex items-center gap-3 rounded-lg">
                           <Avatar><AvatarImage src={user.photoURL} /><AvatarFallback><UserIcon/></AvatarFallback></Avatar>
                           <div>
                               <p className="font-semibold text-foreground">{user.displayName}</p>
                               <p className="text-xs text-muted-foreground">{user.email}</p>
                           </div>
                        </button>
                    )) : (
                         searchQuery && <div className="p-4 text-center">
                            <p className="text-sm font-semibold">Nenhum utilizador encontrado.</p>
                            <p className="text-xs text-muted-foreground mt-1">Verifique o nome ou e-mail digitado.</p>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

const ChatMessage = ({ message, isMine }: { message: MessagePayload, isMine: boolean }) => {
    const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '...';

    return (
        <div className={cn('flex w-full', isMine ? 'justify-end' : 'justify-start')}>
            <div className={cn(
                'max-w-xs sm:max-w-md md:max-w-lg px-4 py-2.5 rounded-2xl shadow-sm', 
                isMine 
                    ? 'bg-primary text-primary-foreground rounded-br-none' 
                    : 'bg-card text-card-foreground rounded-tl-none'
            )}>
                {!isMine && (
                    <div className="font-semibold text-sm mb-1 text-primary">{message.senderName}</div>
                )}
                <p className="text-sm break-words whitespace-pre-wrap">{message.text}</p>
                <span className={cn('block text-[11px] mt-1.5 text-right', isMine ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                    {time}
                </span>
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
  const messagesListenerRef = useRef<{ ref: any; callback: any } | null>(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });

  useEffect(() => { scrollToBottom(); }, [messages]);
  
  const handleSelectConversation = useCallback((conversation: Conversation) => {
    if (!rtdb) return;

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

  }, [rtdb]);

  const handleSelectUser = async (user: UserProfile) => {
    if (!rtdb || !currentUser || !db) return;
    
    await createOrUpdateConversation(rtdb, db, currentUser, user);
    
    const channelId = getChannelName(currentUser.uid, user.uid);
    const conversation: Conversation = {
        channelId,
        isGroup: false,
        displayName: user.displayName || 'Utilizador',
        photoURL: user.photoURL,
        members: { [currentUser.uid]: true, [user.uid]: true },
    };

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
      const now = serverTimestamp();
      
      const messagePayload = {
        text: newMessage.trim(),
        senderId: currentUser.uid,
        senderName: currentUser.displayName || `Utilizador ${currentUser.uid.substring(0, 4)}`,
        timestamp: now,
      };
      
      await push(messagesRef, messagePayload);

      const memberIds = Object.keys(selectedConversation.members);
      const updates: { [key: string]: any } = {};
      memberIds.forEach(memberId => {
          updates[`/conversations/${memberId}/${channelId}/lastMessage`] = newMessage.trim();
          updates[`/conversations/${memberId}/${channelId}/lastMessageTimestamp`] = now;
      });
      
      await update(ref(rtdb), updates);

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
            <div className="flex items-center gap-3">
                <MessageSquare className="text-primary h-6 w-6"/>
                <h2 className="text-xl font-bold text-foreground">
                    Conversas
                </h2>
            </div>
        </header>
        
        <div className="p-2 border-b border-border">
          <SearchUserDialog onSelectUser={handleSelectUser} />
          <Button variant="ghost" className="w-full justify-start text-sm font-medium text-muted-foreground hover:text-foreground" disabled>
              <Users className="mr-2 h-4 w-4" />
              Criar Grupo
          </Button>
        </div>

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
                Nenhuma conversa anterior. Inicie uma nova para começar.
             </div>
          )}
        </div>
      </aside>

      <main className="flex flex-col flex-1 h-full bg-background">
        {selectedConversation ? (
          <>
            <header className="p-4 bg-card border-b border-border shadow-sm flex items-center gap-4">
              <Avatar className="h-11 w-11">
                <AvatarImage src={selectedConversation.photoURL} alt={selectedConversation.displayName} />
                <AvatarFallback><UserIcon className="w-5 h-5" /></AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-lg font-bold text-card-foreground">{selectedConversation.displayName}</h2>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                <div className="space-y-4">
                    {messages.map(msg => <ChatMessage key={msg.id} message={msg} isMine={msg.senderId === currentUser?.uid} />)}
                </div>
              <div ref={messagesEndRef} />
            </div>

            <footer className="p-4 bg-card border-t border-border">
              <form onSubmit={sendMessage} className="flex space-x-3 items-center">
                <Input
                  type="text"
                  className="flex-1 bg-input h-11 rounded-full px-5"
                  placeholder="Escreva sua mensagem aqui..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  disabled={!selectedConversation}
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="bg-primary text-primary-foreground rounded-full w-11 h-11 flex-shrink-0 hover:bg-primary/90 disabled:opacity-50"
                  disabled={!selectedConversation || !newMessage.trim()}
                >
                  <Send className="w-5 h-5"/>
                </Button>
              </form>
            </footer>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 p-6 text-center text-muted-foreground">
            <MessageSquare className="w-16 h-16 mb-4" />
            <p className="text-xl font-semibold">Selecione uma conversa</p>
            <p className="text-sm mt-2">Ou inicie uma nova conversa para começar a conversar.</p>
          </div>
        )}
      </main>
    </div>
  );
};
