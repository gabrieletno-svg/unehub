'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/context/auth-context';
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
import { Loader2, MessageSquare, Send, User as UserIcon, MoreVertical, Paperclip, Smile } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { useConversations } from '@/hooks/use-conversations';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose, DialogTrigger } from '@/components/ui/dialog';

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
    
    // Pesquisa por nome E por e-mail em paralelo para eficiência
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
        
        // Função auxiliar para processar os snapshots e evitar duplicados
        const processSnapshot = (snapshot: any) => {
            snapshot.forEach((doc: any) => {
                const userData = { uid: doc.id, ...doc.data() } as UserProfile;
                // Adiciona o utilizador apenas se não for o utilizador atual e ainda não estiver no mapa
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

const createOrUpdateConversation = async (rtdb: any, db: Firestore, currentUser: any, otherUser: UserProfile): Promise<Conversation> => {
    const channelId = getChannelName(currentUser.uid, otherUser.uid);
    const now = serverTimestamp();

    // Cria/Atualiza metadados da conversa para o utilizador atual
    const conversationRefUser = ref(rtdb, `conversations/${currentUser.uid}/${channelId}`);
    const conversationUserData: Conversation = {
        channelId: channelId,
        isGroup: false,
        members: { [otherUser.uid]: true, [currentUser.uid]: true },
        displayName: otherUser.displayName,
        photoURL: otherUser.photoURL,
        lastMessageTimestamp: Date.now(), // Usa timestamp local para ordenação imediata
    };
    await set(conversationRefUser, conversationUserData);

    // Cria/Atualiza metadados da conversa para o outro utilizador
    const conversationRefOther = ref(rtdb, `conversations/${otherUser.uid}/${channelId}`);
    const conversationOtherData: Conversation = {
        channelId: channelId,
        isGroup: false,
        members: { [otherUser.uid]: true, [currentUser.uid]: true },
        displayName: currentUser.displayName,
        photoURL: currentUser.photoURL,
        lastMessageTimestamp: Date.now(),
    };
    await set(conversationRefOther, conversationOtherData);
    
    return conversationUserData;
};


// --- Componentes da UI ---

const ConversationItem = ({ conversation, onClick, isSelected }: { conversation: Conversation; onClick: () => void; isSelected: boolean }) => (
    <div
        className={cn(
            "w-full text-left p-3 transition-colors duration-150 flex items-center gap-3 rounded-lg cursor-pointer",
            isSelected ? 'bg-accent' : 'hover:bg-accent/50'
        )}
        onClick={onClick}
    >
        <Avatar className="h-10 w-10 flex-shrink-0">
            <AvatarImage src={conversation.photoURL} alt={conversation.displayName} />
            <AvatarFallback className='bg-muted'><UserIcon className="w-5 h-5 text-muted-foreground" /></AvatarFallback>
        </Avatar>
        <div className="flex-1 overflow-hidden">
            <p className="font-semibold text-sm truncate">{conversation.displayName}</p>
            {conversation.lastMessage && <p className="text-xs text-muted-foreground truncate">{conversation.lastMessage}</p>}
        </div>
        {conversation.lastMessageTimestamp && (
            <span className="text-xs text-muted-foreground self-start ml-2">
                {new Date(conversation.lastMessageTimestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
        )}
    </div>
);

const SearchResultItem = ({ user, onSelect }: { user: UserProfile; onSelect: (user: UserProfile) => void }) => (
    <div onClick={() => onSelect(user)} className="w-full text-left p-3 hover:bg-accent/50 transition-colors duration-150 flex items-center gap-3 rounded-lg cursor-pointer">
        <Avatar className='h-10 w-10'>
            <AvatarImage src={user.photoURL} />
            <AvatarFallback className='bg-muted'><UserIcon className="w-5 h-5 text-muted-foreground"/></AvatarFallback>
        </Avatar>
        <div>
            <p className="font-semibold">{user.displayName}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
    </div>
);


const ChatMessage = ({ message, isMine }: { message: MessagePayload, isMine: boolean }) => {
    const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';

    return (
        <div className={cn('flex w-full my-1.5', isMine ? 'justify-end' : 'justify-start')}>
            <div className={cn(
                'max-w-md px-4 py-2.5 rounded-2xl shadow-md', 
                isMine 
                    ? 'bg-primary text-primary-foreground rounded-br-none' 
                    : 'bg-card text-card-foreground rounded-tl-none border'
            )}>
                <p className="text-sm break-words whitespace-pre-wrap">{message.text}</p>
                <span className={cn('block text-[11px] mt-1.5 text-right', isMine ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                    {time}
                </span>
            </div>
        </div>
    );
};

const SearchUserDialog = ({ onSelectUser }: { onSelectUser: (user: UserProfile) => void }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const { currentUser, db } = useAuth();

  useEffect(() => {
    const handler = setTimeout(() => {
        if (searchQuery && currentUser && db) {
            setIsSearching(true);
            searchUsers(db, searchQuery, currentUser.uid)
              .then(setSearchResults)
              .finally(() => setIsSearching(false));
        } else {
            setSearchResults([]);
        }
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery, db, currentUser]);

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Nova Conversa</DialogTitle>
        <DialogDescription>
          Procure por um colaborador pelo nome ou e-mail para iniciar uma conversa privada.
        </DialogDescription>
      </DialogHeader>
      <div className="py-4">
        <Input 
          placeholder="Digite o nome ou e-mail..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
          {isSearching ? (
            <div className="flex justify-center items-center py-4"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : searchResults.length > 0 ? (
            searchResults.map(user => (
              <DialogClose asChild key={user.uid}>
                <SearchResultItem user={user} onSelect={onSelectUser} />
              </DialogClose>
            ))
          ) : (
            searchQuery && <p className="text-center text-sm text-muted-foreground py-4">Nenhum utilizador encontrado.</p>
          )}
        </div>
      </div>
    </DialogContent>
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

    // Cancela a subscrição anterior para evitar múltiplas escutas
    if (messagesListenerRef.current) {
        off(messagesListenerRef.current.ref, 'value', messagesListenerRef.current.callback);
    }
    
    setSelectedConversation(conversation);
    setMessages([]); // Limpa as mensagens antigas antes de carregar as novas

    const messagesQuery = rtdbQuery(ref(rtdb, `chats/${conversation.channelId}/messages`), limitToLast(50));
    
    const callback = onValue(messagesQuery, (snapshot) => {
      const data = snapshot.val();
      const loadedMessages: MessagePayload[] = data 
          ? Object.keys(data).map(key => ({ id: key, ...data[key] })).sort((a, b) => a.timestamp - b.timestamp)
          : [];
      setMessages(loadedMessages);
    });
    
    // Armazena a nova referência da subscrição
    messagesListenerRef.current = { ref: messagesQuery, callback };

  }, [rtdb]);

  const handleSelectUserFromSearch = async (user: UserProfile) => {
    if (!rtdb || !currentUser || !db) return;
    
    const newConversationData = await createOrUpdateConversation(rtdb, db, currentUser, user);
    handleSelectConversation(newConversationData);
  };


  useEffect(() => {
    // Função de limpeza ao desmontar o componente para cancelar a subscrição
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
        senderName: currentUser.displayName || 'Utilizador',
        timestamp: now,
      };
      
      await push(messagesRef, messagePayload);

      // Atualiza a última mensagem e o timestamp para ambos os utilizadores na conversa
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
      <div className="flex h-screen w-full items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
    );
  }

  return (
    <div className="flex h-screen font-sans bg-background text-foreground">
      
      {/* Coluna de Conversas e Ações */}
      <div className={cn(
        "w-full sm:w-2/5 lg:w-1/3 flex flex-col bg-card/50 border-r border-border transition-all duration-300",
        selectedConversation && "hidden sm:flex"
      )}>
        <header className="p-4 border-b border-border flex justify-between items-center">
            <h2 className="text-xl font-bold">
                Conversas
            </h2>
            <div className='flex gap-2'>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">Iniciar Conversa</Button>
                </DialogTrigger>
                <SearchUserDialog onSelectUser={handleSelectUserFromSearch} />
              </Dialog>
              <Button variant="outline" size="sm" disabled>Criar Grupo</Button>
            </div>
        </header>
        
        <div className="flex-1 overflow-y-auto p-2">
            {isLoadingConversations ? (
                <div className="flex justify-center items-center h-full"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : conversations.length > 0 ? (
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
      </div>

      {/* Área de Chat Principal */}
      <main className={cn(
          "flex-1 flex-col h-full bg-background",
          !selectedConversation ? "hidden sm:flex" : "flex"
      )}>
        {selectedConversation ? (
          <>
            <header className="p-4 bg-card/50 border-b border-border flex items-center justify-between gap-4">
              <div className='flex items-center gap-4'>
                <Button variant="ghost" size="icon" className="sm:hidden" onClick={() => setSelectedConversation(null)}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                </Button>
                <Avatar className="h-10 w-10">
                  <AvatarImage src={selectedConversation.photoURL} alt={selectedConversation.displayName} />
                  <AvatarFallback className='bg-muted'><UserIcon className="w-5 h-5 text-muted-foreground" /></AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="text-lg font-bold">{selectedConversation.displayName}</h2>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground"><MoreVertical className='w-5 h-5'/></Button>
            </header>

            <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-4">
                    {messages.map(msg => <ChatMessage key={msg.id} message={msg} isMine={msg.senderId === currentUser?.uid} />)}
                </div>
              <div ref={messagesEndRef} />
            </div>

            <footer className="p-4 bg-card/50 border-t border-border">
              <form onSubmit={sendMessage} className="flex space-x-3 items-center">
                <div className='flex-1 relative'>
                  <Input
                    type="text"
                    className="flex-1 bg-background h-12 rounded-full px-6 border-border focus-visible:ring-primary"
                    placeholder="Escreva sua mensagem..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    disabled={!selectedConversation}
                    autoComplete="off"
                  />
                  <div className='absolute right-4 top-1/2 -translate-y-1/2 flex gap-2'>
                    <Button type='button' variant='ghost' size='icon' className='text-muted-foreground hover:text-foreground'><Paperclip className='w-5 h-5'/></Button>
                    <Button type='button' variant='ghost' size='icon' className='text-muted-foreground hover:text-foreground'><Smile className='w-5 h-5'/></Button>
                  </div>
                </div>
                <Button
                  type="submit"
                  size="icon"
                  className={cn(
                    "bg-muted text-muted-foreground rounded-full w-12 h-12 flex-shrink-0 transition-colors duration-300",
                    newMessage.trim() && "bg-primary text-primary-foreground hover:bg-primary/90"
                  )}
                  disabled={!selectedConversation || !newMessage.trim()}
                >
                  <Send className="w-5 h-5"/>
                </Button>
              </form>
            </footer>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 p-6 text-center text-muted-foreground">
            <MessageSquare className="w-16 h-16 mb-4 text-border" />
            <p className="text-xl font-semibold">Selecione uma conversa</p>
            <p className="text-sm mt-2">Ou procure por alguém para iniciar um novo chat.</p>
          </div>
        )}
      </main>
    </div>
  );
};
