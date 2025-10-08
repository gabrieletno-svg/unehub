
'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import PubNub from 'pubnub';
import { cn } from '@/lib/utils';
import { Loader2, Send, User, MessageSquare, Power, WifiOff } from 'lucide-react';

// --- Configuração e Constantes ---

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
};

// ATENÇÃO: Substitua pelas suas chaves PubNub reais
const PUBNUB_PUBLISH_KEY = process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY || 'pub-c-your-pub-key';
const PUBNUB_SUBSCRIBE_KEY = process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY || 'sub-c-your-sub-key';

// Mock de utilizadores para a UI de seleção
const MOCK_USERS = [
  { id: 'user_alice', name: 'Alice' },
  { id: 'user_bob', name: 'Bob' },
  { id: 'user_charlie', name: 'Charlie' },
];

/**
 * Gera um nome de canal canónico e privado para uma conversa 1:1.
 * Ordena os UIDs para garantir que ambos os utilizadores chegam ao mesmo canal.
 * @param {string} uid1 - UID do primeiro utilizador.
 * @param {string} uid2 - UID do segundo utilizador.
 * @returns {string} O nome do canal de chat.
 */
const getChannelName = (uid1: string, uid2: string): string => {
  return ['chat', uid1, uid2].sort().join('_');
};


// --- Componente Principal ---

export default function ChatPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [pubnubClient, setPubnubClient] = useState<PubNub | null>(null);
  const [status, setStatus] = useState('Aguardando inicialização...');
  const [error, setError] = useState('');

  const [messages, setMessages] = useState<any[]>([]);
  const [messageInput, setMessageInput] = useState('');
  
  const [chatMate, setChatMate] = useState<{id: string; name: string} | null>(null);
  const currentChannel = useMemo(() => {
    if (userId && chatMate) {
      return getChannelName(userId, chatMate.id);
    }
    return null;
  }, [userId, chatMate]);
  
  const scrollViewportRef = useRef<HTMLDivElement>(null);

  // --- Efeitos de Ciclo de Vida ---

  // Efeito para inicialização do Firebase Auth
  useEffect(() => {
    if (getApps().length === 0) {
      initializeApp(firebaseConfig);
    }
    const auth = getAuth();
    setStatus('Autenticando...');

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserId(user.uid);
      } else {
        signInAnonymously(auth).catch((authError) => {
          console.error("Firebase Anonymous Auth Error:", authError);
          setError('Falha ao autenticar.');
          setStatus('Erro de autenticação.');
        });
      }
    });

    // Função de limpeza para o listener do Firebase Auth
    return () => unsubscribe();
  }, []);

  // Efeito para inicialização do PubNub (depende do userId)
  useEffect(() => {
    if (userId && !pubnubClient) {
      setStatus('Conectando ao chat...');
      const pn = new PubNub({
        publishKey: PUBNUB_PUBLISH_KEY,
        subscribeKey: PUBNUB_SUBSCRIBE_KEY,
        uuid: userId,
      });

      // Listener para verificar a conexão
      const listener = {
        status: (statusEvent: PubNub.StatusEvent) => {
          if (statusEvent.category === 'PNConnectedCategory') {
            setPubnubClient(pn); // Define o cliente aqui
            setStatus('Conectado');
            setError('');
          } else if (statusEvent.category === 'PNNetworkIssuesCategory' || statusEvent.category === 'PNNetworkDownCategory') {
              setError('Problema de rede. A tentar reconectar...');
              setStatus('Erro de rede');
          } else if (statusEvent.category === 'PNAccessDeniedCategory') {
              setError('Acesso negado. Verifique as chaves da API.');
              setStatus('Erro de chave');
          }
        },
      };
      pn.addListener(listener);
      
      // A subscrição inicial é apenas para testar a conexão
      pn.subscribe({ channels: ['connection-test'] });

      // Função de limpeza para o cliente PubNub
      return () => {
        pn.removeListener(listener);
        pn.unsubscribeAll();
        pn.stop();
      };
    }
  }, [userId, pubnubClient]);

  // Efeito para gerir subscrições de canais de chat
  useEffect(() => {
    if (pubnubClient && currentChannel) {
        // Função para carregar histórico de mensagens
        const fetchHistory = async () => {
            try {
                const history = await pubnubClient.history({
                    channel: currentChannel,
                    count: 100,
                });
                setMessages(history.messages.map(m => ({ ...m.entry, timetoken: m.timetoken })));
            } catch (histError) {
                console.error("PubNub History Error:", histError);
                setError('Falha ao carregar o histórico de mensagens.');
            }
        };

        fetchHistory();

        // Adiciona o listener para novas mensagens
        const messageListener = {
            message: (messageEvent: any) => {
                if (messageEvent.channel === currentChannel) {
                    setMessages((prevMessages) => [...prevMessages, { ...messageEvent.message, timetoken: messageEvent.timetoken }]);
                }
            },
        };
        pubnubClient.addListener(messageListener);
        pubnubClient.subscribe({ channels: [currentChannel] });

        // Função de limpeza para o canal atual
        return () => {
            pubnubClient.removeListener(messageListener);
            pubnubClient.unsubscribe({ channels: [currentChannel] });
        };
    }
  }, [pubnubClient, currentChannel]);
  
  // Efeito para scroll automático
  useEffect(() => {
    if (scrollViewportRef.current) {
        scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [messages]);


  // --- Funções de Callback Memorizadas ---

  const selectChatMate = useCallback((user: {id: string; name: string}) => {
    if (user.id === userId) {
      setError("Não pode conversar consigo mesmo.");
      return;
    }
    setError('');
    setMessages([]); // Limpa mensagens ao trocar de chat
    setChatMate(user);
  }, [userId]);

  const sendMessage = useCallback(async () => {
    const messageText = messageInput.trim();
    if (!messageText || !pubnubClient || !currentChannel || !userId) {
      return;
    }

    try {
      await pubnubClient.publish({
        channel: currentChannel,
        message: { text: messageText, sender: userId },
      });
      setMessageInput('');
    } catch (pubError) {
      console.error("PubNub Publish Error:", pubError);
      setError('Falha ao enviar a mensagem. Verifique a sua conexão.');
    }
  }, [messageInput, pubnubClient, currentChannel, userId]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendMessage();
    }
  };
  
  const isConnected = status === 'Conectado';


  // --- Renderização ---

  return (
    <div className="flex h-full font-sans bg-card/50 text-foreground">
      {/* Sidebar de Utilizadores */}
      <aside className="w-1/3 max-w-xs border-r border-border flex flex-col">
        <header className="p-4 border-b border-border">
          <h2 className="text-lg font-semibold flex items-center gap-2"><MessageSquare className="w-5 h-5 text-primary"/> Conversas</h2>
        </header>
        <div className="flex-1 overflow-y-auto p-2">
          {MOCK_USERS.map((user) => (
            <button
              key={user.id}
              onClick={() => selectChatMate(user)}
              disabled={!isConnected || user.id === userId}
              className={cn(
                "w-full text-left flex items-center gap-3 p-3 rounded-lg transition-colors",
                chatMate?.id === user.id ? 'bg-primary/20' : 'hover:bg-accent',
                !isConnected && 'cursor-not-allowed opacity-50',
                user.id === userId && 'opacity-30'
              )}
            >
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                <User className="w-5 h-5 text-muted-foreground" />
              </div>
              <span className="font-medium">{user.name} {user.id === userId && '(Você)'}</span>
            </button>
          ))}
        </div>
        <footer className="p-4 border-t border-border">
            <div
                className={cn(
                    "flex items-center gap-2 text-sm",
                    isConnected ? "text-green-500" : "text-amber-500",
                    error && "text-red-500"
                )}
            >
                {isConnected ? <Power className="w-4 h-4" /> : error ? <WifiOff className="w-4 h-4"/> : <Loader2 className="w-4 h-4 animate-spin" />}
                <span className="truncate">{error || status}</span>
            </div>
        </footer>
      </aside>

      {/* Janela de Conversa Principal */}
      <main className="flex-1 flex flex-col">
        {!chatMate ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <p>Selecione uma conversa para começar.</p>
          </div>
        ) : (
          <>
            <header className="flex items-center p-4 border-b border-border">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center mr-3">
                   <User className="w-5 h-5 text-muted-foreground" />
                </div>
                <h2 className="text-lg font-semibold">{chatMate.name}</h2>
            </header>
            
            <div ref={scrollViewportRef} className="flex-1 p-6 overflow-y-auto">
              <div className="space-y-4">
                {messages.map((msg) => (
                  <div
                    key={msg.timetoken}
                    className={cn(
                      "flex items-end gap-2",
                      msg.sender === userId ? "justify-end" : "justify-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-md rounded-xl px-4 py-2 break-words",
                        msg.sender === userId
                          ? "bg-primary text-primary-foreground rounded-br-none"
                          : "bg-accent rounded-bl-none"
                      )}
                    >
                      <p className="text-sm">{msg.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <footer className="p-4 border-t border-border">
              <div className="relative">
                <Input
                  type="text"
                  placeholder={isConnected ? `Mensagem para ${chatMate.name}...` : 'Aguardando conexão...'}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  disabled={!isConnected}
                  className="pr-12"
                />
                <Button
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                  onClick={sendMessage}
                  disabled={!isConnected || !messageInput.trim()}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}

// Componentes de UI simples para evitar dependências externas
const Input = ({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input
    className={cn(
      "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
);

const Button = ({ className, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { size?: 'icon' }) => (
  <button
    className={cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90",
      props.size === 'icon' ? "h-10 w-10" : "px-4 py-2",
      className
    )}
    {...props}
  >
    {children}
  </button>
);
