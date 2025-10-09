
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
import { Loader2, MessageSquare, Send, User as UserIcon, Users, Search, MoreVertical, Paperclip, Smile } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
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
    return conversationUserData;
};


// --- Componentes da UI ---

const ConversationItem = ({ conversation, onClick, isSelected }: { conversation: Conversation; onClick: () => void; isSelected: boolean }) => (
    <div
        className={cn(
            "w-full text-left p-3 transition-colors duration-150 flex items-center gap-3 rounded-xl cursor-pointer",
            isSelected ? 'bg-indigo-100' : 'hover:bg-gray-100'
        )}
        onClick={onClick}
    >
        <Avatar className="h-10 w-10">
            <AvatarImage src={conversation.photoURL} alt={conversation.displayName} />
            <AvatarFallback className='bg-gray-200'><UserIcon className="w-5 h-5 text-gray-500" /></AvatarFallback>
        </Avatar>
        <div className="flex-1 overflow-hidden">
            <p className="font-semibold text-sm text-gray-800 truncate">{conversation.displayName}</p>
            {conversation.lastMessage && <p className="text-xs text-gray-500 truncate">{conversation.lastMessage}</p>}
        </div>
        {conversation.lastMessageTimestamp && (
            <span className="text-xs text-gray-500 self-start">
                {new Date(conversation.lastMessageTimestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
        )}
    </div>
);

const SearchResultItem = ({ user, onSelect }: { user: UserProfile; onSelect: (user: UserProfile) => void }) => (
    <div onClick={() => onSelect(user)} className="w-full text-left p-3 hover:bg-indigo-50 transition-colors duration-150 flex items-center gap-3 rounded-xl cursor-pointer">
        <Avatar className='h-10 w-10'>
            <AvatarImage src={user.photoURL} />
            <AvatarFallback className='bg-gray-200'><UserIcon className="w-5 h-5 text-gray-500"/></AvatarFallback>
        </Avatar>
        <div>
            <p className="font-semibold text-gray-800">{user.displayName}</p>
            <p className="text-xs text-gray-500">{user.email}</p>
        </div>
    </div>
);


const ChatMessage = ({ message, isMine }: { message: MessagePayload, isMine: boolean }) => {
    const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';

    return (
        <div className={cn('flex w-full my-1', isMine ? 'justify-end' : 'justify-start')}>
            <div className={cn(
                'max-w-md px-4 py-2.5 rounded-xl shadow-sm', 
                isMine 
                    ? 'bg-indigo-600 text-white rounded-br-sm' 
                    : 'bg-white text-gray-800 rounded-bl-sm'
            )}>
                <p className="text-sm break-words whitespace-pre-wrap">{message.text}</p>
                <span className={cn('block text-[11px] mt-1.5 text-right', isMine ? 'text-indigo-200' : 'text-gray-400')}>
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
  
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesListenerRef = useRef<{ ref: any; callback: any } | null>(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });

  useEffect(() => { scrollToBottom(); }, [messages]);
  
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

  const handleSelectConversation = useCallback((conversation: Conversation) => {
    if (!rtdb) return;

    if (messagesListenerRef.current) {
        off(messagesListenerRef.current.ref, 'value', messagesListenerRef.current.callback);
    }
    
    setSelectedConversation(conversation);
    setMessages([]);
    setSearchQuery('');
    setSearchResults([]);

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

  const handleSelectUserFromSearch = async (user: UserProfile) => {
    if (!rtdb || !currentUser || !db) return;
    
    const newConversationData = await createOrUpdateConversation(rtdb, db, currentUser, user);
    handleSelectConversation(newConversationData as Conversation);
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
        senderName: currentUser.displayName || 'Utilizador',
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
      <div className="flex h-screen w-full items-center justify-center bg-gray-50"><Loader2 className="h-8 w-8 animate-spin text-indigo-600" /></div>
    );
  }

  return (
    <div className="flex h-screen font-sans bg-gray-100 text-gray-900">
      
      {/* Coluna de Contatos e Busca */}
      <div className={cn(
        "w-full sm:w-96 flex flex-col bg-gray-50 border-r border-gray-200 transition-all duration-300",
        selectedConversation && "hidden sm:flex"
      )}>
        <header className="p-4 border-b border-gray-200 flex justify-between items-center bg-white shadow-sm">
            <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                    <AvatarImage src={currentUser?.photoURL || ''} alt={currentUser?.displayName || ''} />
                    <AvatarFallback className='bg-gray-200'><UserIcon className="w-5 h-5 text-gray-500" /></AvatarFallback>
                </Avatar>
                <h2 className="text-xl font-bold text-gray-800">
                    Conversas
                </h2>
            </div>
            <Button variant="ghost" size="icon" className="text-gray-500 hover:text-indigo-600"><MoreVertical className='w-5 h-5'/></Button>
        </header>

        <div className="p-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <Input 
                    placeholder="Procurar ou iniciar conversa..."
                    className="w-full bg-white rounded-full pl-10 h-11"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2">
            {isSearching ? (
                <div className="flex justify-center items-center h-full"><Loader2 className="h-6 w-6 animate-spin text-indigo-600" /></div>
            ) : searchQuery ? (
                <div className="space-y-1">
                    <p className="text-xs font-semibold text-gray-500 px-3 py-2 uppercase">Resultados da Busca</p>
                    {searchResults.length > 0 ? searchResults.map(user => (
                        <SearchResultItem key={user.uid} user={user} onSelect={handleSelectUserFromSearch} />
                    )) : (
                        <p className="text-center text-sm text-gray-500 py-4">Nenhum utilizador encontrado.</p>
                    )}
                </div>
            ) : isLoadingConversations ? (
                <div className="flex justify-center items-center h-full"><Loader2 className="h-6 w-6 animate-spin text-indigo-600" /></div>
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
                <div className="p-4 text-center text-sm text-gray-500">
                    Nenhuma conversa anterior. Inicie uma nova para começar.
                </div>
            )}
        </div>
      </div>

      {/* Área de Chat Principal */}
      <main className={cn(
          "flex-1 flex-col h-full bg-white",
          !selectedConversation ? "hidden sm:flex" : "flex"
      )}>
        {selectedConversation ? (
          <>
            <header className="p-4 bg-white border-b border-gray-200 shadow-sm flex items-center justify-between gap-4">
              <div className='flex items-center gap-4'>
                <Button variant="ghost" size="icon" className="sm:hidden" onClick={() => setSelectedConversation(null)}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                </Button>
                <Avatar className="h-10 w-10">
                  <AvatarImage src={selectedConversation.photoURL} alt={selectedConversation.displayName} />
                  <AvatarFallback className='bg-gray-200'><UserIcon className="w-5 h-5 text-gray-500" /></AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="text-lg font-bold text-gray-800">{selectedConversation.displayName}</h2>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="text-gray-500 hover:text-indigo-600"><MoreVertical className='w-5 h-5'/></Button>
            </header>

            <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                <div className="space-y-4">
                    {messages.map(msg => <ChatMessage key={msg.id} message={msg} isMine={msg.senderId === currentUser?.uid} />)}
                </div>
              <div ref={messagesEndRef} />
            </div>

            <footer className="p-4 bg-white border-t border-gray-200">
              <form onSubmit={sendMessage} className="flex space-x-3 items-center">
                <div className='flex-1 relative'>
                  <Input
                    type="text"
                    className="flex-1 bg-gray-100 h-12 rounded-full px-6 border-transparent focus-visible:ring-indigo-500"
                    placeholder="Escreva sua mensagem..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    disabled={!selectedConversation}
                    autoComplete="off"
                  />
                  <div className='absolute right-4 top-1/2 -translate-y-1/2 flex gap-2'>
                    <Button type='button' variant='ghost' size='icon' className='text-gray-500 hover:text-indigo-600'><Paperclip className='w-5 h-5'/></Button>
                    <Button type='button' variant='ghost' size='icon' className='text-gray-500 hover:text-indigo-600'><Smile className='w-5 h-5'/></Button>
                  </div>
                </div>
                <Button
                  type="submit"
                  size="icon"
                  className={cn(
                    "bg-gray-200 text-gray-400 rounded-full w-12 h-12 flex-shrink-0 transition-colors duration-300",
                    newMessage.trim() && "bg-indigo-600 text-white hover:bg-indigo-700"
                  )}
                  disabled={!selectedConversation || !newMessage.trim()}
                >
                  <Send className="w-5 h-5"/>
                </Button>
              </form>
            </footer>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 p-6 text-center text-gray-500 bg-gray-50">
            <MessageSquare className="w-16 h-16 mb-4 text-gray-300" />
            <p className="text-xl font-semibold">Selecione uma conversa</p>
            <p className="text-sm mt-2">Ou procure por alguém para iniciar um novo chat.</p>
          </div>
        )}
      </main>
    </div>
  );
};

    