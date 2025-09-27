'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { BrainCircuit, Send, Loader2, User, Sparkles } from 'lucide-react';
import { chat } from '@/ai/flows/chat-flow';
import type { ChatMessage } from '@/ai/types';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export default function UneaiPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({
        top: scrollAreaRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (input.trim() === '' || isLoading) return;

    const userMessage: ChatMessage = { role: 'user', content: [{ text: input.trim() }] };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await chat([...messages, userMessage]);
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
  };
  
  const suggestionPrompts = [
      'Crie um roteiro para um vídeo do YouTube sobre as últimas tendências de IA.',
      'Escreva um e-mail para minha equipe resumindo nossa reunião de hoje.',
      'Corrija a gramática e a clareza da seguinte frase: ...',
      'Faça um brainstorm de 5 nomes de produtos para uma nova marca de café.',
  ]

  return (
    <div className="flex flex-col h-screen bg-background text-foreground">
      <header className="flex items-center justify-between p-4 px-6 border-b">
        <div className="flex items-center gap-3">
          <BrainCircuit className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-xl font-bold">UneAI</h1>
            <p className="text-sm text-muted-foreground">Seu assistente de IA pessoal</p>
          </div>
        </div>
        <Link href="/">
          <Button variant="outline">Voltar para o Início</Button>
        </Link>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-4xl h-full flex flex-col bg-card rounded-xl border">
          <ScrollArea className="flex-1 p-6" ref={scrollAreaRef}>
            <div className="space-y-6">
              {messages.length === 0 && !isLoading ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground pt-20">
                    <div className="bg-primary/10 p-5 rounded-full mb-6">
                       <Sparkles className="h-12 w-12 text-primary" strokeWidth={1.5} />
                    </div>
                    <h2 className="text-2xl font-semibold text-foreground mb-2">Como posso ajudar hoje?</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-2xl mt-8">
                        {suggestionPrompts.map(prompt => (
                            <button key={prompt} onClick={() => setInput(prompt)} className="text-left p-3 bg-accent hover:bg-accent/80 rounded-lg text-sm transition-colors">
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
                      <Avatar className="w-8 h-8 bg-primary/20">
                        <AvatarFallback className="bg-transparent">
                          <BrainCircuit className="w-5 h-5 text-primary" />
                        </AvatarFallback>
                      </Avatar>
                    )}
                    <div
                      className={cn(
                        'max-w-lg rounded-xl px-4 py-3 text-sm',
                        message.role === 'user'
                          ? 'bg-primary/90 text-primary-foreground'
                          : 'bg-accent text-accent-foreground'
                      )}
                    >
                      <p className="whitespace-pre-wrap">{message.content[0].text}</p>
                    </div>
                    {message.role === 'user' && (
                       <Avatar className="w-8 h-8">
                        <AvatarFallback><User /></AvatarFallback>
                      </Avatar>
                    )}
                  </div>
                ))
              )}
               {isLoading && (
                  <div className="flex items-start gap-4">
                     <Avatar className="w-8 h-8 bg-primary/20">
                        <AvatarFallback className="bg-transparent">
                          <BrainCircuit className="w-5 h-5 text-primary" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="max-w-lg rounded-xl px-4 py-3 bg-accent text-accent-foreground">
                          <div className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin"/>
                            <span>Pensando...</span>
                          </div>
                      </div>
                  </div>
                )}
            </div>
          </ScrollArea>
          <div className="p-4 border-t">
            <div className="relative">
              <Textarea
                placeholder="Pergunte qualquer coisa ao UneAI..."
                className="pr-16 bg-input min-h-[50px] resize-none"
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
                type="submit"
                size="icon"
                className="absolute right-3 top-1/2 -translate-y-1/2"
                onClick={handleSendMessage}
                disabled={isLoading || input.trim() === ''}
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
      </main>
    </div>
  );
}
