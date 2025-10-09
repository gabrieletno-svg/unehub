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
import { collection, query, where, getDocs, doc, type Firestore } from 'firebase/firestore';
import type { UserProfile, ChatMessage as MessagePayload } from '@/lib/types';
import { Loader2, MessageSquare, Send, User as UserIcon, Search, ArrowLeft } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import Link from 'next/link';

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

const UserSearchItem = ({ user, onClick }: { user: UserProfile; onClick: () => void }) => (
    <div
        className="w-full text-left p-3 hover:bg-gray-100 transition-colors duration-150 flex items-center gap-3 rounded-lg cursor-pointer"
        onClick={onClick}
    >
        <Avatar className="h-10 w-10 flex-shrink-0">
            <AvatarImage src={user.photoURL} alt={user.displayName} />
            <AvatarFallback className="bg-gray-200 text-gray-500">{user.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="flex-1 overflow-hidden">
            <p className="font-semibold text-sm truncate text-gray-800">{user.displayName}</p>
            <p className="text-xs text-gray-500 truncate">{user.email}</p>
        </div>
    </div>
);

const ChatBubble = ({ message, isMine }: { message: MessagePayload; isMine: boolean }) => {
    const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';

    return (
        <div className={cn('flex w-full my-2', isMine ? 'justify-end' : 'justify-start')}>
            <div className={cn('flex items-end gap-2 max-w-lg')}>
                {!isMine && (
                    <Avatar className="h-8 w-8 flex-shrink-0">
                        <AvatarFallback className="bg-gray-200 text-gray-500">U</AvatarFallback>
                    </Avatar>
                )}
                <div className={cn(
                    'px-4 py-2.5 rounded-xl shadow',
                    isMine
                        ? 'bg-indigo-600 text-white rounded-br-sm'
                        : 'bg-white text-gray-800 rounded-bl-sm'
                )}>
                    <p className="text-sm break-words whitespace-pre-wrap">{message.text}</p>
                    <span className={cn('block text-[11px] mt-1 text-right', isMine ? 'text-indigo-200' : 'text-gray-400')}>
                        {time}
                    </span>
                </div>
            </div>
        </div>
    );
};

// --- Main Chat Page Component ---

export default function ChatPage() {
    const { currentUser, db, rtdb, loading: authLoading } = useAuth();
    
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    
    const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
    const [messages, setMessages] = useState<MessagePayload[]>([]);
    const [newMessage, setNewMessage] = useState('');

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesListenerRef = useRef<{ ref: any; callback: any } | null>(null);

    // Debounced search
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

    // Scroll to bottom when new messages arrive
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSelectUser = useCallback((user: UserProfile) => {
        if (!rtdb || !currentUser) return;

        setSelectedUser(user);

        // Unsubscribe from previous channel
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

    const sendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!rtdb || !selectedUser || !newMessage.trim() || !currentUser) return;

        try {
            const channelId = getChannelName(currentUser.uid, selectedUser.uid);
            const messagesRef = ref(rtdb, `chats/${channelId}/messages`);
            
            const messagePayload = {
                text: newMessage.trim(),
                senderId: currentUser.uid,
                senderName: currentUser.displayName || 'Utilizador',
                timestamp: serverTimestamp(),
            };

            await push(messagesRef, messagePayload);
            setNewMessage('');
        } catch (e: any) {
            console.error("Error sending RTDB message:", e);
        }
    };
    
    // Cleanup listener on component unmount
    useEffect(() => {
        return () => {
            if (messagesListenerRef.current) {
                off(messagesListenerRef.current.ref, 'value', messagesListenerRef.current.callback);
            }
        };
    }, []);

    if (authLoading) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-gray-50">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
        );
    }
    
    const showChat = selectedUser !== null;

    return (
        <div className="flex h-screen font-sans bg-gray-100">
            {/* Side Navigation */}
            <aside className="w-20 hidden md:flex flex-col items-center bg-indigo-800 text-indigo-100 py-4 space-y-6">
                <Link href="/">
                    <Image src="/logo-icon.png" alt="UneHub Logo" width={40} height={40} className="object-contain" priority />
                </Link>
                 <div className="flex flex-col items-center space-y-4">
                    <Button variant="ghost" size="icon" className="text-white bg-indigo-700/50 h-12 w-12 rounded-xl">
                        <MessageSquare className="h-6 w-6"/>
                    </Button>
                 </div>
            </aside>
            
            {/* Contacts Panel */}
            <div className={cn(
                "w-full md:w-2/5 lg:w-1/3 flex flex-col bg-gray-50 border-r border-gray-200 shadow-lg",
                showChat && "hidden md:flex"
            )}>
                <header className="p-4 border-b border-gray-200">
                    <h2 className="text-xl font-bold text-gray-800">Conversas</h2>
                    <div className="relative mt-4">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400"/>
                        <Input
                            placeholder="Procurar colaborador..."
                            className="bg-white pl-10 h-11"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </header>
                <div className="flex-1 overflow-y-auto p-2">
                    {isSearching ? (
                        <div className="flex justify-center items-center py-4"><Loader2 className="h-6 w-6 animate-spin text-indigo-600" /></div>
                    ) : searchResults.length > 0 ? (
                        searchResults.map(user => (
                            <UserSearchItem key={user.uid} user={user} onClick={() => handleSelectUser(user)} />
                        ))
                    ) : searchTerm ? (
                        <p className="text-center text-sm text-gray-500 py-4">Nenhum utilizador encontrado.</p>
                    ): (
                         <div className="text-center text-sm text-gray-500 py-10 px-4">
                            Procure por um colaborador pelo nome ou e-mail para iniciar uma conversa.
                        </div>
                    )}
                </div>
            </div>

            {/* Chat Area */}
            <main className={cn(
                "flex-1 flex-col h-full bg-white",
                !showChat ? "hidden md:flex" : "flex"
            )}>
                {selectedUser ? (
                    <>
                        <header className="p-4 bg-white border-b border-gray-200 flex items-center justify-between gap-4 shadow-sm">
                            <div className='flex items-center gap-4'>
                                <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSelectedUser(null)}>
                                    <ArrowLeft className="h-6 w-6 text-gray-600" />
                                </Button>
                                <Avatar className="h-10 w-10 border-2 border-white shadow">
                                    <AvatarImage src={selectedUser.photoURL} alt={selectedUser.displayName} />
                                    <AvatarFallback className='bg-gray-200 text-gray-500'>{selectedUser.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <h2 className="text-lg font-bold text-gray-800">{selectedUser.displayName}</h2>
                                    <p className="text-xs text-green-500 font-semibold">Online</p>
                                </div>
                            </div>
                        </header>
                        <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                            <div className="space-y-4">
                                {messages.map(msg => <ChatBubble key={msg.id} message={msg} isMine={msg.senderId === currentUser?.uid} />)}
                            </div>
                            <div ref={messagesEndRef} />
                        </div>
                        <footer className="p-4 bg-white border-t border-gray-200">
                            <form onSubmit={sendMessage} className="flex space-x-3 items-center">
                                <Input
                                    type="text"
                                    className="flex-1 bg-gray-100 h-12 rounded-full px-6 border-gray-200 focus-visible:ring-indigo-500"
                                    placeholder="Escreva sua mensagem..."
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    autoComplete="off"
                                />
                                <Button
                                    type="submit"
                                    size="icon"
                                    className={cn(
                                        "bg-gray-200 text-gray-400 rounded-full w-12 h-12 flex-shrink-0 transition-colors duration-300 shadow",
                                        newMessage.trim() && "bg-indigo-600 text-white hover:bg-indigo-700"
                                    )}
                                    disabled={!newMessage.trim()}
                                >
                                    <Send className="w-5 h-5"/>
                                </Button>
                            </form>
                        </footer>
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center flex-1 p-6 text-center text-gray-500">
                        <MessageSquare className="w-20 h-20 mb-4 text-gray-300" />
                        <p className="text-xl font-semibold text-gray-700">Bem-vindo ao Chat UneHub</p>
                        <p className="text-sm mt-2">Selecione um utilizador na lista para abrir um canal de chat.</p>
                    </div>
                )}
            </main>
        </div>
    );
}
