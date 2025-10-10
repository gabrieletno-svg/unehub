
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
import { collection, query, where, getDocs, doc, type Firestore, setDoc, onSnapshot, orderBy, Timestamp, updateDoc, increment, type User } from 'firebase/firestore';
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
import { useConversations } from '@/hooks/use-conversations';

// --- Helper Functions ---

const getChannelName = (uid1: string, uid2: string) => {
  return [uid1, uid2].sort().join('_');
};

const searchUsers = async (db: Firestore, searchTerm: string, currentUserUid: string): Promise<UserProfile[]> => {
    if (!searchTerm.trim()) return [];
    // Normalize the search term to match the tokens in Firestore
    const term = searchTerm.trim().toLowerCase();

    const usersRef = collection(db, 'users');
    // This single query is efficient because `searchTokens` is an array-field indexed by Firestore.
    // It finds any document where the normalized term is one of the elements in the searchTokens array.
    const q = query(usersRef, where('searchTokens', 'array-contains', term));

    try {
        const querySnapshot = await getDocs(q);
        const users: UserProfile[] = [];
        querySnapshot.forEach((doc) => {
            const userData = { uid: doc.id, ...doc.data() } as UserProfile;
            // Exclude the current user from the search results
            if (userData.uid !== currentUserUid) {
                users.push(userData);
            }
        });
        return users;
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
            "w-full text-left p-3 hover:bg-accent transition-colors duration-150 flex items-center gap-3 cursor-pointer border-b border-border/50 relative",
            isSelected && 'bg-accent'
        )}
        onClick={onClick}
    >
        {conversation.unreadCount > 0 && (
            <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary"></div>
        )}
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

const SearchUserDialog = ({ open, onOpenChange, onSelectUser, db, currentUser }: { open: boolean, onOpenChange: (open: boolean) => void, onSelectUser: (user: UserProfile) => void, db: Firestore | null, currentUser: User | null }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    useEffect(() => {
        if (!open) {
            setSearchTerm('');
            setSearchResults([]);
        }
    }, [open]);

    const handleSearch = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (searchTerm.trim() && currentUser && db) {
            setIsSearching(true);
            const users = await searchUsers(db, searchTerm, currentUser.uid);
            setSearchResults(users);
            setIsSearching(false);
        } else {
            setSearchResults([]);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Nova Conversa</DialogTitle>
                    <DialogDescription>
                        Procure por um colaborador pelo nome ou e-mail para iniciar uma conversa.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSearch} className="flex items-center gap-2">
                    <Input
                        placeholder="Procurar por nome ou e-mail..."
                        className="flex-1 h-11 bg-input"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <Button type="submit" size="icon" className="w-11 h-11 bg-primary text-primary-foreground rounded-full flex-shrink-0" disabled={!searchTerm.trim() || isSearching}>
                        {isSearching ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                    </Button>
                </form>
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
                    ) : searchTerm && !isSearching ? (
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
    const { conversations, isLoading: isLoadingConversations } = useConversations();
    
    const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
    const [messages, setMessages] = useState<MessagePayload[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [isSearchOpen, setIsSearchOpen] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesListenerRef = useRef<{ ref: any; callback: any } | null>(null);
    
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSelectUser = useCallback(async (user: UserProfile) => {
        if (!rtdb || !currentUser || !db) return;
        
        setSelectedUser(user);
        setIsSearchOpen(false); // Close dialog on selection

        if (messagesListenerRef.current) {
            off(messagesListenerRef.current.ref, 'value', messagesListenerRef.current.callback);
        }

        // Reset unread count for this conversation
        const conversationRef = doc(db, `users/${currentUser.uid}/conversations/${user.uid}`);
        await setDoc(conversationRef, { unreadCount: 0 }, { merge: true });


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

    }, [rtdb, currentUser, db]);
    
    const handleSelectConversation = useCallback((conversation: Conversation) => {
        if (!currentUser) return;
        const otherUserId = conversation.channelId.replace(currentUser.uid, '').replace('_', '');
        const userProfile: UserProfile = {
            uid: otherUserId,
            displayName: conversation.displayName,
            photoURL: conversation.photoURL || '',
            email: '', // Not needed for selection, can be fetched if required
        };
        handleSelectUser(userProfile);
    }, [currentUser, handleSelectUser]);


    const sendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!rtdb || !selectedUser || !newMessage.trim() || !currentUser || !db) return;

        try {
            const channelId = getChannelName(currentUser.uid, selectedUser.uid);
            const messagesRef = ref(rtdb, `chats/${channelId}/messages`);
            
            await push(messagesRef, {
                text: newMessage.trim(),
                senderId: currentUser.uid,
                senderName: currentUser.displayName || 'Utilizador',
                timestamp: serverTimestamp(),
            });
            
            const messageForMeta = newMessage.trim();
            setNewMessage('');
            
            if (db) {
              const now = Timestamp.now();
              const messageData = {
                  lastMessage: messageForMeta,
                  lastMessageTimestamp: now,
              };

              // Update conversation for current user
              setDoc(doc(db, `users/${currentUser.uid}/conversations/${selectedUser.uid}`), {
                  ...messageData,
                  channelId: channelId,
                  displayName: selectedUser.displayName,
                  photoURL: selectedUser.photoURL,
              }, { merge: true });

               // Update conversation for the other user and increment unread count
               const recipientConversationRef = doc(db, `users/${selectedUser.uid}/conversations/${currentUser.uid}`);
               setDoc(recipientConversationRef, {
                  ...messageData,
                  channelId: channelId,
                  displayName: currentUser.displayName,
                  photoURL: currentUser.photoURL,
                  unreadCount: increment(1)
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
                 <div className="p-3 space-y-2 border-b border-border">
                    <Button variant="ghost" className="w-full justify-between items-center bg-card hover:bg-accent" onClick={() => setIsSearchOpen(true)}>
                        <span>Iniciar chat individual</span>
                        <Plus className="h-4 w-4" />
                    </Button>
                     <Button variant="ghost" className="w-full justify-between items-center bg-card hover:bg-accent" disabled>
                        <span>Criar grupo de chat</span>
                        <Plus className="h-4 w-4" />
                    </Button>
                </div>
                <div className="p-3 flex items-center gap-2 border-b border-t border-border">
                    <MessageSquare className="h-6 w-6 text-primary" />
                    <h2 className="text-lg font-semibold">Conversas</h2>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {isLoadingConversations ? (
                         <div className="flex items-center justify-center h-full">
                           <Loader2 className="h-8 w-8 animate-spin text-primary" />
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
                db={db}
                currentUser={currentUser}
            />
        </div>
    );
}
