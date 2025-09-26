'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Video, Mic, UserPlus, Send, Paperclip } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { summarizeTranscript } from '@/ai/flows/summarize-transcript-flow';
import Link from 'next/link';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';


interface Message {
    sender: 'You' | 'Other';
    text: string;
    avatar: string;
}

export default function MeetingsPage() {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [isMeetingActive, setIsMeetingActive] = useState(false);
  const [summary, setSummary] = useState('');
  const [transcript, setTranscript] = useState('');
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);

  useEffect(() => {
    // Stop camera when meeting ends
    if (!isMeetingActive && videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
      setHasCameraPermission(false);
    }
  }, [isMeetingActive]);

  const handleStartMeeting = async () => {
    setIsMeetingActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      setHasCameraPermission(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error('Error accessing camera/mic:', error);
      setHasCameraPermission(false);
      setIsMeetingActive(false);
      toast({
        variant: 'destructive',
        title: 'Acesso à Câmera Negado',
        description:
          'Por favor, habilite a permissão da câmera e do microfone nas configurações do seu navegador para usar este aplicativo.',
      });
    }
  };

  const handleEndMeeting = () => {
    setIsMeetingActive(false);
    setIsRecording(false);
  };
  
  const handleGenerateSummary = async () => {
    if (!transcript) {
      toast({
        variant: 'destructive',
        title: 'Transcrição vazia',
        description: 'Por favor, insira uma transcrição para gerar um resumo.',
      });
      return;
    }
    setIsLoadingSummary(true);
    setSummary('');
    try {
      const result = await summarizeTranscript({ transcript });
      setSummary(result.summary);
    } catch (error) {
      console.error('Error generating summary:', error);
      toast({
        variant: 'destructive',
        title: 'Erro ao Gerar Resumo',
        description: 'Ocorreu um erro ao tentar gerar o resumo. Tente novamente.',
      });
    } finally {
      setIsLoadingSummary(false);
    }
  };
  
  const handleInvite = () => {
    toast({
        title: 'Função não implementada',
        description: 'A funcionalidade de convite ainda não foi implementada.',
      });
  }

  const handleToggleRecording = () => {
    if (!isMeetingActive) {
      toast({
        variant: 'destructive',
        title: 'Reunião não iniciada',
        description: 'Você precisa iniciar uma reunião para começar a gravar.',
      });
      return;
    }
    setIsRecording(!isRecording);
    // TODO: Implement actual recording logic here
     toast({
        title: isRecording ? 'Gravação Parada' : 'Gravação Iniciada',
        description: isRecording ? 'A gravação foi interrompida.' : 'A transcrição em tempo real foi ativada.',
      });
  };

  const handleSendMessage = () => {
    if (chatInput.trim()) {
        const newMessage: Message = {
            sender: 'You',
            text: chatInput.trim(),
            avatar: 'https://github.com/shadcn.png'
        }
        setMessages(prev => [...prev, newMessage]);
        setChatInput('');

         // Simulate a reply after a short delay
        setTimeout(() => {
            const replyMessage: Message = {
                sender: 'Other',
                text: 'Essa é uma resposta automática para fins de demonstração.',
                avatar: 'https://github.com/avataaars.png'
            }
            setMessages(prev => [...prev, replyMessage]);
        }, 1500);
    }
  };

  const handleFileUpload = () => {
    toast({
        title: 'Função não implementada',
        description: 'O upload de arquivos ainda não foi implementado.',
      });
  }

  return (
    <div className="flex flex-col h-screen bg-background text-foreground">
       <header className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2">
                <svg
                    width="32"
                    height="32"
                    viewBox="0 0 100 100"
                    xmlns="http://www.w3.org/2000/svg"
                >
                    <defs>
                    <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop
                        offset="0%"
                        style={{ stopColor: '#41ae71', stopOpacity: 1 }}
                        />
                        <stop
                        offset="100%"
                        style={{ stopColor: '#044422', stopOpacity: 1 }}
                        />
                    </linearGradient>
                    </defs>
                    <rect width="100" height="100" rx="20" fill="url(#grad1)" />
                    <text
                    x="50%"
                    y="50%"
                    dominantBaseline="central"
                    textAnchor="middle"
                    fontSize="40"
                    fontWeight="bold"
                    fill="white"
                    >
                    OH
                    </text>
                </svg>
                <h1 className="text-xl font-semibold hidden sm:block">OneHub Reuniões</h1>
            </Link>
        </div>
        <Link href="/">
           <Button variant="outline">Voltar para o Início</Button>
        </Link>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        {/* Main content: Video + Controls */}
        <div className="lg:col-span-9 xl:col-span-9 flex flex-col bg-card/50">
            <div className="flex-1 flex items-center justify-center p-4 relative">
                 {isMeetingActive ? (
                <video
                    ref={videoRef}
                    className="w-full h-full object-cover rounded-md bg-muted"
                    autoPlay
                    muted
                />
                ) : (
                <div className="flex flex-col items-center justify-center text-center w-full h-full rounded-md bg-muted text-muted-foreground p-8">
                    <Video className="h-16 w-16 mb-4" />
                    <h2 className="text-2xl font-semibold mb-2">Pronto para começar?</h2>
                    <p className="max-w-md">Inicie uma nova reunião para ativar sua câmera e começar a colaborar com sua equipe.</p>
                </div>
                )}
                 {!hasCameraPermission && isMeetingActive && (
                <div className="absolute top-4 left-4 right-4">
                    <Alert variant="destructive">
                        <AlertTitle>Acesso à Câmera Necessário</AlertTitle>
                        <AlertDescription>
                        Por favor, permita o acesso à câmera para usar este
                        recurso.
                        </AlertDescription>
                    </Alert>
                </div>
                )}
            </div>

            <div className="bg-background/80 backdrop-blur-sm border-t p-4">
                <div className="max-w-3xl mx-auto flex items-center justify-center gap-4">
                     {!isMeetingActive ? (
                        <Button size="lg" onClick={handleStartMeeting} className="flex-1 max-w-xs">
                            <Video className="mr-2" /> Iniciar Reunião
                        </Button>
                        ) : (
                        <Button size="lg" onClick={handleEndMeeting} variant="destructive">
                            Encerrar Reunião
                        </Button>
                    )}
                    <Button size="lg" variant="outline" onClick={handleToggleRecording} disabled={!isMeetingActive}>
                        <Mic className={isRecording ? "text-red-500 animate-pulse" : ""} />
                        <span className="hidden sm:inline ml-2">{isRecording ? 'Parar Gravação' : 'Gravar e Transcrever'}</span>
                    </Button>
                    <Button size="lg" variant="outline" onClick={handleInvite} disabled={!isMeetingActive}>
                        <UserPlus />
                         <span className="hidden sm:inline ml-2">Convidar</span>
                    </Button>
                </div>
            </div>
        </div>

        {/* Sidebar: Chat, Transcript, Summary */}
        <aside className="lg:col-span-3 xl:col-span-3 flex flex-col bg-card border-l overflow-hidden">
             <Tabs defaultValue="chat" className="flex flex-col h-full">
                <TabsList className="grid w-full grid-cols-3 rounded-none">
                    <TabsTrigger value="chat">Chat</TabsTrigger>
                    <TabsTrigger value="transcript">Transcrição</TabsTrigger>
                    <TabsTrigger value="summary">Resumo</TabsTrigger>
                </TabsList>
                <TabsContent value="chat" className="flex-1 flex flex-col p-4 space-y-4 overflow-hidden">
                     <ScrollArea className="flex-1 pr-4">
                        <div className="space-y-4">
                        {messages.map((msg, index) => (
                             <div key={index} className={`flex items-start gap-3 ${msg.sender === 'You' ? 'justify-end' : ''}`}>
                                 {msg.sender !== 'You' && <Avatar className="h-8 w-8 border"><AvatarImage src={msg.avatar} /><AvatarFallback>{msg.sender.charAt(0)}</AvatarFallback></Avatar>}
                                 <div className={`rounded-lg px-3 py-2 max-w-xs ${msg.sender === 'You' ? 'bg-primary text-primary-foreground' : 'bg-accent'}`}>
                                     <p className="text-sm">{msg.text}</p>
                                 </div>
                                  {msg.sender === 'You' && <Avatar className="h-8 w-8 border"><AvatarImage src={msg.avatar} /><AvatarFallback>Y</AvatarFallback></Avatar>}
                            </div>
                        ))}
                         {messages.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
                                <Send className="h-10 w-10 mb-2" />
                                <p className="text-sm">O chat da reunião aparecerá aqui.</p>
                                <p className="text-xs">Inicie uma reunião para começar a conversar.</p>
                            </div>
                         )}
                        </div>
                    </ScrollArea>
                    <div className="flex items-center gap-2 pt-2 border-t">
                        <Input 
                            placeholder="Digite sua mensagem..." 
                            className="flex-1 bg-background" 
                            value={chatInput} 
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                            disabled={!isMeetingActive}
                        />
                         <Button variant="ghost" size="icon" onClick={handleFileUpload} disabled={!isMeetingActive}><Paperclip/></Button>
                         <Button onClick={handleSendMessage} disabled={!isMeetingActive}><Send/></Button>
                    </div>
                </TabsContent>
                <TabsContent value="transcript" className="flex-1 flex flex-col p-4 overflow-hidden">
                     <Card className="flex-1 bg-accent/30 border-dashed">
                         <CardContent className="p-4 h-full">
                            <Textarea
                                placeholder="A transcrição da sua reunião aparecerá aqui quando a gravação for iniciada..."
                                className="bg-transparent border-none focus-visible:ring-0 focus-visible:ring-offset-0 h-full resize-none text-sm"
                                value={transcript}
                                onChange={(e) => setTranscript(e.target.value)}
                                readOnly={!isRecording}
                            />
                         </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="summary" className="flex-1 flex flex-col p-4 space-y-4 overflow-hidden">
                    <div className="flex items-center justify-between">
                        <h3 className="font-semibold">Resumo Gerado (IA)</h3>
                         <Button size="sm" onClick={handleGenerateSummary} disabled={isLoadingSummary || !transcript}>
                            {isLoadingSummary ? 'Gerando...' : 'Gerar Resumo'}
                         </Button>
                    </div>
                     <ScrollArea className="flex-1 pr-4">
                        <Card className="bg-accent/30 min-h-full">
                            <CardContent className="p-4">
                            {isLoadingSummary ? (
                                <div className="flex items-center justify-center h-full space-x-2 text-muted-foreground">
                                    <div className="h-2 w-2 rounded-full bg-primary animate-pulse"></div>
                                    <p className="text-sm">Analisando a transcrição...</p>
                                </div>
                            ) : summary ? (
                                <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                                    {summary}
                                </p>
                            ): (
                                <div className="flex items-center justify-center h-full text-center text-muted-foreground">
                                    <p className="text-sm">Clique em "Gerar Resumo" após uma transcrição para ver o resumo da IA aqui.</p>
                                </div>
                            )}
                            </CardContent>
                        </Card>
                    </ScrollArea>
                </TabsContent>
            </Tabs>
        </aside>
      </main>
    </div>
  );
}
