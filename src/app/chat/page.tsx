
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
} from 'firebase/database';
import { collection, query, where, getDocs, doc, type Firestore, setDoc, onSnapshot, orderBy, Timestamp } from 'firebase/firestore';
import type { UserProfile, ChatMessage as MessagePayload, Conversation } from '@/lib/types';
import { Loader2, MessageSquare, Send, User as UserIcon, Search, ArrowLeft, Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

// --- Helper Functions ---

const getChannelName = (uid1: string, uid2: string) => {
  return [uid1, uid2].sort().join('_');
};

const searchUsers = async (db: Firestore, searchTerm: string, currentUserUid: string): Promise<UserProfile[]> => {
  if (!searchTerm.trim()) return [];
  const term = searchTerm.trim().toLowerCase();

  const usersRef = collection(db, 'users');
  const nameQuery = query(usersRef, where('searchName', '>=', term), where('searchName', '<=', term + '\uf8ff'));
  const emailQuery = query(usersRef, where('email', '==', term));

  try {
    const [nameSnapshot, emailSnapshot] = await Promise.all([getDocs(nameQuery), getDocs(emailQuery)]);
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
    console.error("Error searching users:", error);
    return [];
  }
};

// --- UI Components ---

const ChatBubble = ({ message, isMine }: { message: MessagePayload; isMine: boolean; }) => {
  const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <div className={cn('flex w-full my-1.5', isMine ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex items-end gap-2 max-w-lg lg:max-w-xl')}>
        <div className={cn(
          'px-3 py-2 rounded-lg shadow-md',
          isMine
            ? 'bg-primary text-primary-foreground rounded-br-none'
            : 'bg-card text-card-foreground rounded-bl-none'
        )}>
          <p className="text-sm break-words whitespace-pre-wrap">{message.text}</p>
          <span className={cn('block text-[10px] mt-1.5 text-right', isMine ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
            {time}
          </span>
        </div>
      </div>
    </div>
  );
};

const ConversationItem = ({ conversation, onClick, isSelected }: { conversation: Conversation; onClick: () => void; isSelected: boolean }) => (
    <div
        className={cn(
            "w-full text-left p-3 hover:bg-accent transition-colors duration-150 flex items-center gap-3 cursor-pointer border-b border-border/50",
            isSelected && 'bg-accent'
        )}
        onClick={onClick}
    >
        <Avatar className="h-12 w-12 flex-shrink-0">
            <AvatarImage src={conversation.photoURL} alt={conversation.displayName} />
            <AvatarFallback className="bg-muted text-muted-foreground">{conversation.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="flex-1 overflow-hidden">
            <div className="flex justify-between items-center">
                <p className="font-semibold text-base truncate text-foreground">{conversation.displayName}</p>
                <p className="text-xs text-muted-foreground flex-shrink-0">{conversation.lastMessageTimestamp ? new Date(conversation.lastMessageTimestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</p>
            </div>
            <p className="text-sm text-muted-foreground truncate">{conversation.lastMessage}</p>
        </div>
    </div>
);

const SearchUserDialog = ({ open, onOpenChange, onSelectUser }: { open: boolean, onOpenChange: (open: boolean) => void, onSelectUser: (user: UserProfile) => void }) => {
    const { currentUser, db } = useAuth();
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    useEffect(() => {
        if (!open) {
            setSearchTerm('');
            setSearchResults([]);
        }
    }, [open]);

    useEffect(() => {
        const handler = setTimeout(() => {
            if (searchTerm && currentUser && db) {
                setIsSearching(true);
                searchUsers(db, searchTerm, currentUser.uid)
                    .then(setSearchResults)
                    .finally(() => setIsSearching(false));
            } else {
                setSearchResults([]);
            }
        }, 300);
        return () => clearTimeout(handler);
    }, [searchTerm, db, currentUser]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Nova Conversa</DialogTitle>
                    <DialogDescription>
                        Procure por um colaborador pelo nome ou e-mail para iniciar uma conversa.
                    </DialogDescription>
                </DialogHeader>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input
                        placeholder="Procurar por nome ou e-mail..."
                        className="pl-10 h-11 bg-input"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
                    {isSearching ? (
                        <div className="flex justify-center items-center py-4"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                    ) : searchResults.length > 0 ? (
                        searchResults.map(user => (
                             <div
                                key={user.uid}
                                className="w-full text-left p-3 hover:bg-accent transition-colors duration-150 flex items-center gap-3 rounded-lg cursor-pointer"
                                onClick={() => onSelectUser(user)}
                            >
                                <Avatar className="h-10 w-10 flex-shrink-0">
                                    <AvatarImage src={user.photoURL} alt={user.displayName} />
                                    <AvatarFallback className="bg-muted text-muted-foreground">{user.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <div className="flex-1 overflow-hidden">
                                    <p className="font-semibold text-sm truncate text-foreground">{user.displayName}</p>
                                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                                </div>
                            </div>
                        ))
                    ) : searchTerm ? (
                        <p className="text-center text-sm text-muted-foreground py-4">Nenhum utilizador encontrado.</p>
                    ) : null}
                </div>
            </DialogContent>
        </Dialog>
    );
}

// --- Main Chat Page Component ---

export default function ChatPage() {
    const { currentUser, db, rtdb, loading: authLoading } = useAuth();
    
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [isLoadingConversations, setIsLoadingConversations] = useState(true);

    const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
    const [messages, setMessages] = useState<MessagePayload[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [isSearchOpen, setIsSearchOpen] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesListenerRef = useRef<{ ref: any; callback: any } | null>(null);
    
    useEffect(() => {
        if (!currentUser || !db) {
            setIsLoadingConversations(false);
            return;
        };

        const q = query(collection(db, `users/${currentUser.uid}/conversations`), orderBy('lastMessageTimestamp', 'desc'));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const convos = snapshot.docs.map(doc => doc.data() as Conversation);
            setConversations(convos);
            setIsLoadingConversations(false);
        }, (error) => {
            console.error("Error fetching conversations:", error);
            setIsLoadingConversations(false);
        });

        return () => unsubscribe();
    }, [currentUser, db]);


    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSelectUser = useCallback((user: UserProfile) => {
        if (!rtdb || !currentUser) return;
        
        setSelectedUser(user);
        setIsSearchOpen(false); // Close dialog on selection

        if (messagesListenerRef.current) {
            off(messagesListenerRef.current.ref, 'value', messagesListenerRef.current.callback);
        }

        setMessages([]);
        const channelId = getChannelName(currentUser.uid, user.uid);
        const messagesQuery = rtdbQuery(ref(rtdb, `chats/${channelId}/messages`), limitToLast(50));

        const callback = onValue(messagesQuery, (snapshot) => {
            const data = snapshot.val();
            const loadedMessages: MessagePayload[] = data
                ? Object.keys(data).map(key => ({ id: key, ...data[key] })).sort((a, b) => a.timestamp - b.timestamp)
                : [];
            setMessages(loadedMessages);
        });

        messagesListenerRef.current = { ref: messagesQuery, callback };

    }, [rtdb, currentUser]);
    
    const handleSelectConversation = useCallback((conversation: Conversation) => {
        if (!currentUser) return;
        const otherUserId = conversation.channelId.replace(currentUser.uid, '').replace('_', '');
        const userProfile: UserProfile = {
            uid: otherUserId,
            displayName: conversation.displayName,
            photoURL: conversation.photoURL || '',
            email: '', // Not needed for selection, can be fetched if required
            searchName: ''
        };
        handleSelectUser(userProfile);
    }, [currentUser, handleSelectUser]);


    const sendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!rtdb || !selectedUser || !newMessage.trim() || !currentUser) return;

        try {
            const channelId = getChannelName(currentUser.uid, selectedUser.uid);
            const messagesRef = ref(rtdb, `chats/${channelId}/messages`);
            
            await push(messagesRef, {
                text: newMessage.trim(),
                senderId: currentUser.uid,
                senderName: currentUser.displayName || 'Utilizador',
                timestamp: serverTimestamp(),
            });
            
            setNewMessage('');
            
            if (db) {
              const now = Timestamp.now();
              const messageData = {
                  lastMessage: newMessage.trim(),
                  lastMessageTimestamp: now,
              };

              // Update conversation for current user
              setDoc(doc(db, `users/${currentUser.uid}/conversations/${selectedUser.uid}`), {
                  ...messageData,
                  channelId: channelId,
                  displayName: selectedUser.displayName,
                  photoURL: selectedUser.photoURL,
              }, { merge: true });

               // Update conversation for the other user
               setDoc(doc(db, `users/${selectedUser.uid}/conversations/${currentUser.uid}`), {
                  ...messageData,
                  channelId: channelId,
                  displayName: currentUser.displayName,
                  photoURL: currentUser.photoURL,
              }, { merge: true });
            }


        } catch (e: any) {
            console.error("Error sending RTDB message:", e);
        }
    };
    
    useEffect(() => {
        return () => {
            if (messagesListenerRef.current) {
                off(messagesListenerRef.current.ref, 'value', messagesListenerRef.current.callback);
            }
        };
    }, []);

    if (authLoading) {
        return (
            <div className="flex h-full w-full items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }
    
    const showChat = selectedUser !== null;

    return (
        <div className="flex h-full font-sans bg-background text-foreground">
            {/* Conversations Panel */}
            <div className={cn(
                "w-full md:w-2/5 lg:w-1/3 flex-shrink-0 flex flex-col bg-card border-r border-border",
                showChat && "hidden md:flex"
            )}>
                <div className="p-3 border-b border-border space-y-2">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                        <Input
                            placeholder="Pesquisar ou começar uma nova conversa"
                            className="pl-10 h-10 bg-input rounded-full"
                            onFocus={() => setIsSearchOpen(true)}
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {isLoadingConversations ? (
                         <div className="p-3 space-y-3">
                           <div className="flex items-center gap-3">
                               <Skeleton className="h-12 w-12 rounded-full" />
                               <div className="flex-1 space-y-2">
                                   <Skeleton className="h-4 w-3/4" />
                                   <Skeleton className="h-3 w-1/2" />
                               </div>
                           </div>
                           <div className="flex items-center gap-3">
                               <Skeleton className="h-12 w-12 rounded-full" />
                               <div className="flex-1 space-y-2">
                                   <Skeleton className="h-4 w-3/4" />
                                   <Skeleton className="h-3 w-1/2" />
                               </div>
                           </div>
                         </div>
                    ) : conversations.length > 0 ? (
                        conversations.map(convo => (
                            <ConversationItem 
                                key={convo.channelId} 
                                conversation={convo} 
                                onClick={() => handleSelectConversation(convo)}
                                isSelected={selectedUser?.uid === convo.channelId.replace(currentUser?.uid || '', '').replace('_', '')}
                            />
                        ))
                    ) : (
                         <div className="text-center text-sm text-muted-foreground py-10 px-4">
                            Nenhuma conversa anterior.
                        </div>
                    )}
                </div>
            </div>

            {/* Chat Area */}
            <main className={cn(
                "flex-1 flex-col h-full bg-background",
                !showChat ? "hidden md:flex" : "flex"
            )}>
                {selectedUser ? (
                    <>
                        <header className="p-3 bg-card border-b border-border flex items-center justify-between gap-4 shadow-sm">
                            <div className='flex items-center gap-4'>
                                <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSelectedUser(null)}>
                                    <ArrowLeft className="h-6 w-6" />
                                </Button>
                                <Avatar className="h-10 w-10">
                                    <AvatarImage src={selectedUser.photoURL} alt={selectedUser.displayName} />
                                    <AvatarFallback className='bg-muted text-muted-foreground'>{selectedUser.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <h2 className="text-lg font-bold">{selectedUser.displayName}</h2>
                                    <p className="text-xs text-green-500 font-semibold">Online</p>
                                </div>
                            </div>
                        </header>
                        <div className="flex-1 overflow-y-auto p-4 md:p-6">
                            <div className="space-y-2">
                                {messages.map(msg => <ChatBubble key={msg.id} message={msg} isMine={msg.senderId === currentUser?.uid} />)}
                            </div>
                            <div ref={messagesEndRef} />
                        </div>
                        <footer className="px-4 py-3 bg-card border-t border-border">
                            <form onSubmit={sendMessage} className="flex space-x-3 items-center">
                                <Input
                                    type="text"
                                    className="flex-1 bg-input h-11 rounded-full px-5 focus-visible:ring-primary"
                                    placeholder="Escreva sua mensagem..."
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    autoComplete="off"
                                />
                                <Button
                                    type="submit"
                                    size="icon"
                                    className={cn(
                                        "bg-muted text-muted-foreground rounded-full w-11 h-11 flex-shrink-0 transition-colors duration-300",
                                        newMessage.trim() && "bg-primary text-primary-foreground hover:bg-primary/90"
                                    )}
                                    disabled={!newMessage.trim()}
                                >
                                    <Send className="w-5 h-5"/>
                                </Button>
                            </form>
                        </footer>
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center flex-1 p-6 text-center text-muted-foreground">
                        <MessageSquare className="w-20 h-20 mb-4 text-border" />
                        <p className="text-lg font-semibold text-foreground">Bem-vindo ao Chat</p>
                        <p className="text-sm mt-2">Selecione uma conversa na barra lateral para começar a conversar.</p>
                    </div>
                )}
            </main>
            
            <SearchUserDialog 
                open={isSearchOpen}
                onOpenChange={setIsSearchOpen}
                onSelectUser={handleSelectUser}
            />
        </div>
    );
}

    