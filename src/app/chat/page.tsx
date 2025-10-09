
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
  Database,
} from 'firebase/database';
import { collection, query, where, getDocs, Firestore } from 'firebase/firestore';
import type { UserProfile, ChatMessage as MessagePayload } from '@/lib/types';
import { Loader2, MessageSquare, Send, Search as SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';

interface ChatMessage extends MessagePayload {
    id: string;
}

const getChannelName = (uid1: string, uid2: string) => {
  return [uid1, uid2].sort().join('_');
};

const searchUserByQuery = async (
    db: Firestore, 
    searchTerm: string, 
    currentUserUid: string
): Promise<UserProfile[]> => {
    
    const USERS_COLLECTION_PATH = 'users';
    const EMAIL_FIELD_NAME = 'email';
    const DISPLAY_NAME_FIELD_NAME = 'displayName';

    console.log("--- Iniciando Busca de Usuário ---");
    console.log("Caminho da Coleção:", USERS_COLLECTION_PATH);
    console.log("Campo de E-mail:", EMAIL_FIELD_NAME);
    console.log("Campo de Nome:", DISPLAY_NAME_FIELD_NAME);
    console.log("Termo Buscado:", searchTerm);

    if (!searchTerm.trim()) return [];

    const term = searchTerm.trim();
    const lowercasedTerm = term.toLowerCase();

    try {
        const usersRef = collection(db, USERS_COLLECTION_PATH);
        
        const emailQuery = query(usersRef, where(EMAIL_FIELD_NAME, '==', lowercasedTerm));
        const nameQuery = query(usersRef, 
            where(DISPLAY_NAME_FIELD_NAME, '>=', term),
            where(DISPLAY_NAME_FIELD_NAME, '<=', term + '\uf8ff')
        );

        const [emailSnapshot, nameSnapshot] = await Promise.all([
            getDocs(emailQuery),
            getDocs(nameQuery),
        ]);

        if (emailSnapshot.empty) {
            console.log("Falha na busca por E-mail: 0 resultados.");
        } else {
            console.log(`Sucesso na busca por E-mail: ${emailSnapshot.size} resultado(s) encontrado(s).`);
        }
        
        if (nameSnapshot.empty) {
            console.log("Falha na busca por Nome: 0 resultados.");
        } else {
            console.log(`Sucesso na busca por Nome: ${nameSnapshot.size} resultado(s) encontrado(s).`);
        }
        
        const userMap = new Map<string, UserProfile>();

        emailSnapshot.forEach(doc => {
            userMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
        });

        nameSnapshot.forEach(doc => {
            userMap.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
        });
        
        userMap.delete(currentUserUid);

        console.log(`--- Fim da Busca (${userMap.size} usuário(s) encontrado(s)) ---`);
        return Array.from(userMap.values());

    } catch (error: any) {
        console.error("ERRO DE PERMISSÃO/REDE NO FIRESTORE:", error.message, error);
        throw new Error("Falha ao buscar usuário. Verifique sua conexão ou as permissões do Firestore.");
    }
}

export default function ChatPage() {
  const { currentUser, db, rtdb, loading: authLoading } = useAuth();
  const { toast } = useToast();
  
  const [chatMate, setChatMate] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const rtdbRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
      const handler = setTimeout(() => {
          if (searchQuery && currentUser) {
              setIsSearching(true);
              searchUserByQuery(db, searchQuery, currentUser!.uid)
                .then(setSearchResults)
                .catch(err => toast({ variant: 'destructive', title: 'Erro na busca', description: err.message }))
                .finally(() => setIsSearching(false));
          } else {
              setSearchResults([]);
          }
      }, 300);
      return () => clearTimeout(handler);
  }, [searchQuery, db, currentUser, toast]);
  
  const selectChatMate = useCallback((mate: UserProfile) => {
    if (!rtdb || !currentUser?.uid) return;

    if (rtdbRef.current) {
      off(rtdbRef.current);
    }
    
    setChatMate(mate);
    setMessages([]);
    setSearchQuery(''); 
    setSearchResults([]);

    const channelId = getChannelName(currentUser.uid, mate.uid);
    const messagesRef = ref(rtdb, `chats/${channelId}/messages`);
    rtdbRef.current = messagesRef; 

    const messagesQuery = rtdbQuery(messagesRef, limitToLast(50));
    
    onValue(messagesQuery, (snapshot) => {
      const data = snapshot.val();
      const loadedMessages: ChatMessage[] = [];
      if (data) {
        Object.keys(data).forEach(key => {
          loadedMessages.push({
            id: key,
            ...data[key],
          });
        });
        
        loadedMessages.sort((a, b) => a.timestamp - b.timestamp);
      }
      setMessages(loadedMessages);
      setTimeout(scrollToBottom, 50); 
    }, (error) => {
      console.error("Erro ao ouvir o RTDB:", error);
      toast({ variant: 'destructive', title: 'Erro de Chat', description: "Falha ao carregar o chat em tempo real." });
    });

  }, [rtdb, currentUser, toast]);

  useEffect(() => {
    // Cleanup listener on component unmount
    return () => {
      if (rtdbRef.current) {
        off(rtdbRef.current);
      }
    };
  }, []);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtdb || !chatMate || !newMessage.trim() || !currentUser) return;

    try {
      const channelId = getChannelName(currentUser.uid, chatMate.uid);
      const messagesRef = ref(rtdb, `chats/${channelId}/messages`);
      
      const messagePayload: Omit<MessagePayload, 'timestamp'> & {timestamp: object} = {
        text: newMessage.trim(),
        senderId: currentUser.uid,
        senderName: currentUser.displayName || `Usuário ${currentUser.uid.substring(0, 4)}`,
        timestamp: serverTimestamp(),
      };

      await push(messagesRef, messagePayload);

      setNewMessage('');
    } catch (e: any) {
      console.error("Erro ao enviar mensagem RTDB:", e);
      toast({ variant: 'destructive', title: 'Erro de Envio', description: "Não foi possível enviar a mensagem." });
    }
  };
  
  const renderMessage = (message: ChatMessage) => {
    const isMine = message.senderId === currentUser?.uid;
    const time = message.timestamp && typeof message.timestamp === 'number' 
        ? new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) 
        : '...';

    return (
      <div key={message.id || message.timestamp} className={`flex ${isMine ? 'justify-end' : 'justify-start'} mb-3`}>
        <div className={`max-w-xs sm:max-w-md px-4 py-2 rounded-2xl shadow-md ${isMine ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-gray-200 text-gray-800 rounded-tl-none'}`}>
          {!isMine && (
             <div className="font-semibold text-sm mb-1 text-indigo-700">{message.senderName || message.senderId.substring(0, 8)}</div>
          )}
          <p className="text-sm break-words">{message.text}</p>
          <span className={`block text-xs mt-1 ${isMine ? 'text-indigo-200' : 'text-gray-500'} text-right`}>{time}</span>
        </div>
      </div>
    );
  };


  if (authLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row h-full font-sans bg-card">
      {/* Coluna Esquerda: Busca e Resultados */}
      <div className="lg:w-1/3 border-r border-border p-4 sm:p-6 bg-background/50 shadow-inner flex flex-col">
        <h2 className="text-xl font-bold mb-4 text-indigo-800 border-b pb-2">Iniciar Conversa</h2>
        
        <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
            type="text"
            className="w-full p-3 pl-9 mb-4 border border-indigo-300 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 transition duration-200 shadow-sm"
            placeholder="Buscar usuário por nome..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            />
        </div>
        
        <div className="overflow-y-auto flex-1">
          {isSearching ? (
             <div className="flex justify-center items-center h-full"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ): searchResults.length > 0 ? (
            searchResults.map(user => (
              <button
                key={user.uid}
                className="w-full text-left p-4 my-2 bg-card rounded-xl shadow-lg hover:bg-indigo-50 transition duration-150 border-l-4 border-indigo-500 transform hover:translate-x-1"
                onClick={() => selectChatMate(user)}
              >
                <p className="font-bold text-lg text-indigo-700">{user.displayName}</p>
                <p className="text-xs text-gray-500">UID: {user.uid.substring(0, 10)}...</p>
              </button>
            ))
          ) : (
            <p className="text-sm text-gray-500 italic mt-6 p-2 text-center">{searchQuery ? 'Nenhum usuário encontrado.' : 'Digite um nome para buscar.'}</p>
          )}
        </div>
      </div>

      {/* Coluna Direita: Área de Chat */}
      <div className="flex flex-col lg:w-2/3 h-full">
        {chatMate ? (
          <>
            <div className="p-4 sm:p-6 bg-card border-b border-border shadow-md">
              <h2 className="text-2xl font-bold text-card-foreground">Chat com: <span className="text-indigo-500">{chatMate.displayName}</span></h2>
              <p className="text-sm text-muted-foreground">Canal: {getChannelName(currentUser!.uid, chatMate.uid)}</p>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-background">
              {messages.length === 0 && (
                  <div className="text-center text-muted-foreground italic pt-10">Inicie a conversa! As mensagens mais antigas serão apagadas periodicamente.</div>
              )}
              {messages.map(renderMessage)}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMessage} className="p-4 sm:p-6 bg-card border-t border-border shadow-inner">
              <div className="flex space-x-3">
                <Input
                  type="text"
                  className="flex-1 p-3 border-2 border-indigo-300 rounded-full focus:ring-indigo-500 focus:border-indigo-500 transition duration-200"
                  placeholder="Escreva sua mensagem aqui..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  disabled={!chatMate || !rtdb}
                />
                <button
                  type="submit"
                  className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-full hover:bg-indigo-700 disabled:opacity-50 transition duration-200 shadow-lg shadow-indigo-500/50"
                  disabled={!chatMate || !newMessage.trim() || !rtdb}
                >
                  <Send className="w-5 h-5"/>
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 p-6 text-indigo-400 bg-background">
            <MessageSquare className="w-20 h-20 mb-4" />
            <p className="text-2xl font-bold">Pronto para Conversar!</p>
            <p className="text-lg mt-2 text-gray-500">Selecione um usuário para abrir o canal de chat.</p>
          </div>
        )}
      </div>
    </div>
  );
};
