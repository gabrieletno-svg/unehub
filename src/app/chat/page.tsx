
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { getAuth, onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { app } from '@/lib/firebase'; // Assumindo que a sua instância da app Firebase é exportada daqui
import PubNub from 'pubnub';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Loader2, MessageSquare, User as UserIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

// --- CONFIGURAÇÃO ---
// Chaves de API da PubNub fornecidas por si.
const PUB_KEY = 'pub-c-80effd9c-090e-4e59-9870-f5b92773277b';
const SUB_KEY = 'sub-c-96fc744f-bcaf-4149-881d-2b629dc6a61e';

// --- COMPONENTE PRINCIPAL DE DIAGNÓSTICO ---
export default function ChatDiagnosticsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [pubnubClient, setPubnubClient] = useState<PubNub | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [status, setStatus] = useState('Initializing Firebase...');
  const [channel] = useState('chat-diagnostics-channel');
  const scrollViewportRef = useRef<HTMLDivElement>(null);

  // 1. Efeito de Autenticação do Firebase
  // Este é o primeiro passo. O código aguarda que o Firebase confirme o estado do utilizador.
  useEffect(() => {
    const auth = getAuth(app);
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        setStatus('Firebase Authenticated. Initializing PubNub...');
      } else {
        try {
          setStatus('No user found. Signing in anonymously...');
          await signInAnonymously(auth);
          // O listener onAuthStateChanged tratará do novo estado do utilizador
        } catch (error) {
          setStatus('Firebase anonymous sign-in failed.');
          console.error("Anonymous sign-in error:", error);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Efeito de Inicialização da PubNub (depende do utilizador)
  // Este efeito SÓ É EXECUTADO DEPOIS que o 'user' for definido pelo primeiro efeito.
  useEffect(() => {
    if (user && !pubnubClient) {
      const pn = new PubNub({
        publishKey: PUB_KEY,
        subscribeKey: SUB_KEY,
        uuid: user.uid
      });
      
      setStatus('PubNub Client Initialized. Setting up listener...');

      const listener = {
        status: (statusEvent: any) => {
          if (statusEvent.category === 'PNConnectedCategory') {
            setStatus('PubNub Connected. Fetching history...');
            pn.fetchMessages(
              { channels: [channel], count: 100 },
              (status, response) => {
                if (status.error) {
                  console.error('Error fetching history:', status);
                  setStatus('Error fetching message history.');
                } else if (response?.channels[channel]) {
                  setMessages(response.channels[channel]);
                  setStatus('Chat Ready!');
                } else {
                   setMessages([]);
                   setStatus('Chat Ready!');
                }
              }
            );
          }
        },
        message: (messageEvent: any) => {
          setMessages(prevMessages => [...prevMessages, messageEvent]);
        },
      };

      pn.addListener(listener);
      pn.subscribe({ channels: [channel] });

      setPubnubClient(pn);

      // Limpeza na desmontagem do componente
      return () => {
        pn.removeListener(listener);
        pn.unsubscribeAll();
        setPubnubClient(null);
      };
    }
  }, [user, channel]); // A dependência pubnubClient foi removida para evitar o loop infinito

  // Efeito para rolar para o fundo
  useEffect(() => {
    if (scrollViewportRef.current) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [messages]);


  const handleSendMessage = () => {
    if (!newMessage.trim() || !pubnubClient || !user) return;

    pubnubClient.publish({
      channel: channel,
      message: {
        text: newMessage,
        senderId: user.uid,
        photoURL: user.photoURL || `https://api.dicebear.com/8.x/lorelei/svg?seed=${user.uid}`
      }
    }).then(() => {
      setNewMessage('');
    }).catch((error) => {
      setStatus('Failed to send message.');
      console.error('PubNub publish error:', error);
    });
  };

  const isReady = status === 'Chat Ready!';

  return (
    <div className="flex h-full flex-col bg-background p-4 md:p-6">
      <div className="mx-auto w-full max-w-2xl flex-1 flex flex-col">
        {/* Cabeçalho */}
        <div className="mb-4 rounded-lg border bg-card p-4 text-center">
          <h1 className="text-xl font-bold">PubNub Chat Diagnostics</h1>
          <p className="text-sm text-muted-foreground">Status: <span className="font-semibold text-primary">{status}</span></p>
          {user && <p className="text-xs text-muted-foreground mt-1">UserID: {user.uid}</p>}
        </div>

        {/* Área do Chat */}
        <ScrollArea className="flex-1 rounded-lg border bg-card/50" viewportRef={scrollViewportRef}>
          <div className="space-y-4 p-4">
            {!pubnubClient ? (
              <div className="flex flex-col items-center justify-center text-center text-muted-foreground py-10">
                <Loader2 className="h-8 w-8 animate-spin mb-4" />
                <p>Awaiting client initialization...</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center text-muted-foreground py-10">
                <MessageSquare className="h-10 w-10 mb-4" />
                <p>No messages yet. Send one to start!</p>
              </div>
            ) : (
              messages.map(msg => {
                const isCurrentUser = msg.publisher === user?.uid;
                // A foto do remetente está na payload da mensagem
                const senderAvatar = msg.message.photoURL || `https://api.dicebear.com/8.x/lorelei/svg?seed=${msg.publisher}`;
                return (
                  <div key={msg.timetoken} className={cn('flex items-end gap-3', isCurrentUser && 'flex-row-reverse')}>
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={senderAvatar} />
                      <AvatarFallback><UserIcon /></AvatarFallback>
                    </Avatar>
                    <div className={cn('max-w-xs rounded-xl px-4 py-2 break-words text-sm', isCurrentUser ? 'rounded-br-none bg-primary text-primary-foreground' : 'rounded-bl-none bg-card')}>
                      {msg.message.text}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>

        {/* Área de Input */}
        <div className="mt-4">
          <div className="relative">
            <Input
              placeholder={isReady ? "Type a message..." : "Please wait..."}
              className="pr-12"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => { if(e.key === 'Enter') handleSendMessage() }}
              disabled={!isReady}
            />
            <Button
              type="submit"
              size="icon"
              className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2"
              onClick={handleSendMessage}
              disabled={!isReady || !newMessage.trim()}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
