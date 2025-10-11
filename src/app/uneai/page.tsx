
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { BrainCircuit, Send, Loader2, User, Sparkles, PlusSquare } from 'lucide-react';
import { chat } from '@/ai/flows/chat-flow';
import type { ChatMessage } from '@/ai/types';
import { cn } from '@/lib/utils';
import { useUser } from '@/firebase';

const suggestionPrompts = [
    'Crie um roteiro para um vídeo do YouTube sobre as últimas tendências de IA.',
    'Escreva um e-mail para a minha equipa a resumir a nossa reunião de hoje.',
    'Corrija a gramática e a clareza da seguinte frase: ...',
    'Faça um brainstorm de 5 nomes de produtos para uma nova marca de café.',
];

export default function UneaiPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const { user: currentUser } = useUser();

  // Scroll to bottom whenever messages change
  useEffect(() => {
    if (scrollViewportRef.current) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = useCallback(async (prompt?: string) => {
    const messageText = (prompt || input).trim();
    if (messageText === '' || isLoading) return;

    const userMessage: ChatMessage = { role: 'user', content: [{ text: messageText }] };
    const newMessages = [...messages, userMessage];

    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const response = await chat(newMessages);
      setMessages(prev => [...prev, response]);
    } catch (error) {
      console.error('Error fetching AI response:', error);
      const errorMessage: ChatMessage = {
        role: 'model',
        content: [{ text: 'Desculpe, ocorreu um erro ao conectar com a IA. Tente novamente mais tarde.' }],
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, messages]);
  
  const handleSuggestionClick = useCallback((prompt: string) => {
    setInput(prompt);
    // Foco imediato na área de texto para edição
    document.querySelector('textarea')?.focus();
  }, []);

  const handleNewChat = useCallback(() => {
    setMessages([]);
  }, []);

  return (
    <div className="relative flex flex-col h-full">
      <header className="flex items-center justify-between p-4 border-b border-border">
          <h1 className="text-xl font-semibold flex items-center gap-2">
              <BrainCircuit className="w-6 h-6 text-primary" />
              <span>Assistente UneAI</span>
          </h1>
          <Button variant="outline" onClick={handleNewChat}>
              <PlusSquare className="w-4 h-4 mr-2" />
              Nova Conversa
          </Button>
      </header>
      <ScrollArea className="flex-1" viewportRef={scrollViewportRef}>
        <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
          {messages.length === 0 && !isLoading ? (
              <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground pt-10 md:pt-20">
                <div className="bg-primary/10 p-5 rounded-full mb-6">
                   <Sparkles className="h-12 w-12 text-primary" strokeWidth={1.5} />
                </div>
                <h2 className="text-2xl md:text-3xl font-semibold text-foreground mb-2">Como posso ajudar hoje?</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-2xl mt-8">
                    {suggestionPrompts.map(prompt => (
                        <button key={prompt} onClick={() => handleSuggestionClick(prompt)} className="text-left p-3 bg-card hover:bg-accent rounded-lg text-sm transition-colors border">
                            {prompt}
                        </button>
                    ))}
                </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <div
                key={index}
                className={cn('flex items-start gap-4', message.role === 'user' ? 'justify-end' : '')}
              >
                {message.role === 'model' && (
                  <Avatar className="w-8 h-8 bg-primary/20 flex-shrink-0">
                    <AvatarFallback className="bg-transparent">
                      <BrainCircuit className="w-5 h-5 text-primary" />
                    </AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn(
                    'max-w-prose rounded-xl px-4 py-3 text-sm',
                    message.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-accent text-accent-foreground'
                  )}
                >
                  <p className="whitespace-pre-wrap">{message.content.map(c => c.text).join('')}</p>
                </div>
                {message.role === 'user' && (
                   <Avatar className="w-8 h-8 flex-shrink-0">
                    <AvatarImage src={currentUser?.photoURL || undefined} alt={currentUser?.displayName || 'User'} />
                    <AvatarFallback>
                      {currentUser?.displayName?.[0].toUpperCase() || <User className="h-4 w-4"/>}
                    </AvatarFallback>
                  </Avatar>
                )}
              </div>
            ))
          )}
           {isLoading && (
              <div className="flex items-start gap-4">
                 <Avatar className="w-8 h-8 bg-primary/20 flex-shrink-0">
                    <AvatarFallback className="bg-transparent">
                      <BrainCircuit className="w-5 h-5 text-primary" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="max-w-lg rounded-xl px-4 py-3 bg-accent text-accent-foreground">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin"/>
                        <span>A pensar...</span>
                      </div>
                  </div>
              </div>
            )}
        </div>
      </ScrollArea>
      <div className="sticky bottom-0 left-0 right-0 bg-background/80 backdrop-blur-sm p-4 md:pb-6">
        <div className="relative max-w-4xl mx-auto">
          <Textarea
            placeholder="Pergunte qualquer coisa ao UneAI..."
            className="pr-16 bg-card min-h-[52px] resize-none border-border shadow-sm"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            disabled={isLoading}
          />
          <Button
            type="button"
            size="icon"
            className="absolute right-3 top-1/2 -translate-y-1/2"
            onClick={() => handleSendMessage()}
            disabled={isLoading || input.trim() === ''}
            aria-label="Enviar mensagem"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
