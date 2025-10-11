
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ref,
  push,
  onValue,
  off,
  serverTimestamp,
  query as rtdbQuery,
  limitToLast,
  set as rtdbSet,
} from 'firebase/database';
import { getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import { doc, type Firestore, setDoc, Timestamp, increment } from 'firebase/firestore';
import type { UserProfile, ChatMessage as MessagePayload, Conversation } from '@/lib/types';
import { Loader2, MessageSquare, Send, Search, ArrowLeft, Plus, AlertTriangle } from 'lucide-react';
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
import { useDebounce } from '@/hooks/use-debounce';
import { useFirebase } from '@/firebase';
import { useToast } from '@/hooks/use-toast';

// --- Helper Functions ---

const getChannelName = (uid1: string, uid2: string) => {
  return [uid1, uid2].sort().join('_');
};

const searchUsers = async (functions: Functions, searchTerm: string): Promise<UserProfile[]> => {
    if (!searchTerm.trim()) return [];
    try {
        const searchUsersFunction = httpsCallable(functions, 'searchUsersV2');
        const result = await searchUsersFunction({ searchTerm });
        return result.data as UserProfile[];
    } catch (error) {
        console.error("Error calling search function:", error);
        return [];
    }
};

// --- UI Components ---

const ChatBubble = React.memo(({ message, isMine }: { message: MessagePayload; isMine: boolean; }) => {
  const time = (message.timestamp && typeof message.timestamp === 'number')
    ? new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : '...';

  return (
    <div className={cn('flex w-full my-1.5', isMine ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex items-end gap-2 max-w-lg lg:max-w-xl')}>
        <div className={cn(
          'px-3 py-2 rounded-lg shadow-md',
          isMine
            ? 'bg-primary text-primary-foreground rounded-br-none'
            : 'bg-card text-card-foreground rounded-bl-none'
        )}>
          <p className="text-sm break-words whitespace-pre-wrap">{message.text || 'Mensagem inválida'}</p>
          <span className={cn('block text-[10px] mt-1.5 text-right', isMine ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
            {time}
          </span>
        </div>
      </div>
    </div>
  );
});
ChatBubble.displayName = 'ChatBubble';

const ConversationItem = React.memo(({ conversation, onClick, isSelected }: { conversation: Conversation; onClick: () => void; isSelected: boolean }) => (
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
            <AvatarFallback className="bg-muted text-muted-foreground">{conversation.displayName?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
        </Avatar>
        <div className="flex-1 overflow-hidden">
            <div className="flex justify-between items-center">
                <p className="font-semibold text-base truncate text-foreground">{conversation.displayName}</p>
                <p className="text-xs text-muted-foreground flex-shrink-0">{conversation.lastMessageTimestamp ? new Date(conversation.lastMessageTimestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</p>
            </div>
            <p className="text-sm text-muted-foreground truncate">{conversation.lastMessage}</p>
        </div>
    </div>
));
ConversationItem.displayName = 'ConversationItem';

const SearchUserDialog = ({ open, onOpenChange, onSelectUser }: { open: boolean, onOpenChange: (open: boolean) => void, onSelectUser: (user: UserProfile) => void }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const debouncedSearchTerm = useDebounce(searchTerm, 400);
    const { functions, isAuthReady } = useFirebase();

    const handleSearch = useCallback(async (term: string) => {
        if (!isAuthReady || !functions) return;
        if (term.trim()) {
            setIsSearching(true);
            const users = await searchUsers(functions, term);
            setSearchResults(users);
            setIsSearching(false);
        } else {
            setSearchResults([]);
        }
    }, [functions, isAuthReady]);

    useEffect(() => {
        handleSearch(debouncedSearchTerm);
    }, [debouncedSearchTerm, handleSearch]);

    const handleButtonClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        handleSearch(searchTerm);
    }, [searchTerm, handleSearch]);
    
    useEffect(() => {
        if (!open) {
            setSearchTerm('');
            setSearchResults([]);
        }
    }, [open]);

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
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" />
                    <Input
                        placeholder="Procurar por nome ou e-mail..."
                        className="h-11 bg-input pl-10 pr-12 w-full"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                         onKeyDown={(e) => {
                            if (e.key === 'Enter' && !isSearching && searchTerm.trim()) {
                                handleSearch(searchTerm);
                            }
                        }}
                    />
                    {(searchTerm.trim() || isSearching) && (
                        <Button
                            size="icon"
                            variant="ghost"
                            onClick={handleButtonClick}
                            disabled={isSearching || !searchTerm.trim()}
                            className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full text-primary hover:bg-primary/10"
                        >
                            {isSearching ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                        </Button>
                    )}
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
                                    <AvatarFallback className="bg-muted text-muted-foreground">{user.displayName?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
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
};

// --- Main Chat Page Component ---

export default function ChatPage() {
    const { user: currentUser, isAuthReady, firestore: db, rtdb, userError, functions } = useFirebase();
    const { conversations, isLoading: isLoadingConversations } = useConversations();
    const { toast } = useToast();
    
    const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
    const [messages, setMessages] = useState<MessagePayload[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesListenerUnsubscribeRef = useRef<(() => void) | null>(null);
    
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);
    
    // CRÍTICO: Limpeza de listener ao desmontar
    useEffect(() => {
        return () => {
            if (messagesListenerUnsubscribeRef.current) {
                messagesListenerUnsubscribeRef.current();
            }
        };
    }, []);

    const handleSelectUser = useCallback(async (user: UserProfile) => {
        // CRÍTICO: Barreira de execução
        if (!isAuthReady || !currentUser || !db || !rtdb) return;
        
        setSelectedUser(user);
        setIsSearchOpen(false);

        // CRÍTICO: Limpa listener anterior
        if (messagesListenerUnsubscribeRef.current) {
            messagesListenerUnsubscribeRef.current();
        }

        try {
            const conversationRef = doc(db, `users/${currentUser.uid}/conversations/${user.uid}`);
            await setDoc(conversationRef, { unreadCount: 0 }, { merge: true });

            setMessages([]);
            const channelId = getChannelName(currentUser.uid, user.uid);
            
            const channelMetaRef = ref(rtdb, `chats/${channelId}/members`);
            await rtdbSet(channelMetaRef, { [currentUser.uid]: true, [user.uid]: true });

            const messagesQuery = rtdbQuery(ref(rtdb, `chats/${channelId}/messages`), limitToLast(50));
            
            const listenerCallback = onValue(messagesQuery, (snapshot) => {
                const data = snapshot.val();
                const loadedMessages: MessagePayload[] = data
                    ? Object.keys(data).map(key => ({ id: key, ...data[key] })).sort((a, b) => a.timestamp - b.timestamp)
                    : [];
                setMessages(loadedMessages);
            }, (error) => {
                console.error("Error fetching messages:", error);
                toast({ variant: 'destructive', title: 'Erro ao carregar mensagens.', description: error.message });
            });

            messagesListenerUnsubscribeRef.current = () => off(messagesQuery, 'value', listenerCallback);
        } catch (error: any) {
            console.error("Error setting up chat channel:", error);
            toast({ variant: 'destructive', title: 'Erro ao iniciar conversa.', description: error.message });
        }
    }, [isAuthReady, currentUser, db, rtdb, toast]);
    
    const handleSelectConversation = useCallback((conversation: Conversation) => {
        // CRÍTICO: Barreira de execução
        if (!isAuthReady || !currentUser || !conversation.channelId) return;
        
        const otherUserId = conversation.channelId.replace(currentUser.uid, '').replace('_', '');
        const userProfile: UserProfile = {
            uid: otherUserId,
            displayName: conversation.displayName,
            photoURL: conversation.photoURL || '',
            email: '', 
        };
        handleSelectUser(userProfile);
    }, [isAuthReady, currentUser, handleSelectUser]);


    const sendMessage = useCallback(async (e: React.FormEvent) => {
        e.preventDefault();
        const textToSend = newMessage.trim();
        // CRÍTICO: Barreira de execução
        if (!isAuthReady || !rtdb || !selectedUser || !textToSend || !currentUser || !db || isSending) return;
        
        setIsSending(true);
        setNewMessage(''); // Limpeza imediata do input

        try {
            const channelId = getChannelName(currentUser.uid, selectedUser.uid);
            const messagesRef = ref(rtdb, `chats/${channelId}/messages`);
            
            await push(messagesRef, {
                text: textToSend,
                senderId: currentUser.uid,
                senderName: currentUser.displayName || `Utilizador ${currentUser.uid.substring(0,4)}`,
                timestamp: serverTimestamp(),
            });
            
            const now = Timestamp.now();
            const messageData = {
                lastMessage: textToSend,
                lastMessageTimestamp: now.toMillis(),
            };

            const currentUserConvoRef = doc(db, `users/${currentUser.uid}/conversations/${selectedUser.uid}`);
            await setDoc(currentUserConvoRef, {
                ...messageData,
                channelId: channelId,
                displayName: selectedUser.displayName,
                photoURL: selectedUser.photoURL,
            }, { merge: true });

            const recipientConvoRef = doc(db, `users/${selectedUser.uid}/conversations/${currentUser.uid}`);
            await setDoc(recipientConvoRef, {
                ...messageData,
                channelId: channelId,
                displayName: currentUser.displayName || '',
                photoURL: currentUser.photoURL || '',
                unreadCount: increment(1)
            }, { merge: true });

        } catch (error: any) {
            console.error("Error sending message:", error);
            toast({ variant: 'destructive', title: 'Erro ao enviar mensagem.', description: error.message });
            setNewMessage(textToSend); // Restaura a mensagem em caso de erro
        } finally {
            setIsSending(false);
        }
    }, [isAuthReady, rtdb, selectedUser, newMessage, currentUser, db, isSending, toast]);
    
    // CRÍTICO: Tela de carregamento enquanto o Firebase não está pronto
    if (!isAuthReady) {
        return (
            <div className="flex h-full w-full items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="ml-4 text-muted-foreground">A inicializar serviços de chat...</p>
            </div>
        );
    }

    // CRÍTICO: Tela de erro explícita
    if (userError) {
        return (
            <div className="flex h-full w-full items-center justify-center bg-background p-4">
                <div className="flex flex-col items-center text-center text-destructive">
                    <AlertTriangle className="h-10 w-10 mb-4" />
                    <h2 className="text-xl font-bold">Erro de Autenticação</h2>
                    <p className="mt-2 text-sm text-muted-foreground max-w-md">Não foi possível conectar aos serviços do Firebase. Verifique as suas permissões e a consola para mais detalhes.</p>
                    <pre className="mt-4 text-xs bg-muted p-2 rounded-md">{userError.message}</pre>
                </div>
            </div>
        );
    }
    
    const showChat = selectedUser !== null;

    return (
        <div className="flex h-full font-sans bg-background text-foreground">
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
                                    <AvatarFallback className='bg-muted text-muted-foreground'>{selectedUser.displayName?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <h2 className="text-lg font-bold">{selectedUser.displayName}</h2>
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
                                    disabled={isSending}
                                />
                                <Button
                                    type="submit"
                                    size="icon"
                                    className={cn(
                                        "bg-muted text-muted-foreground rounded-full w-11 h-11 flex-shrink-0 transition-colors duration-300",
                                        newMessage.trim() && "bg-primary text-primary-foreground hover:bg-primary/90"
                                    )}
                                    disabled={!newMessage.trim() || isSending}
                                >
                                    {isSending ? <Loader2 className="w-5 h-5 animate-spin"/> : <Send className="w-5 h-5"/>}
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
