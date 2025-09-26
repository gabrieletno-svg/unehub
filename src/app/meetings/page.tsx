'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Card,
  CardHeader,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Video, Mic, UserPlus, PhoneOff, VideoOff, MicOff, Maximize, MessageSquare, FileText, Bot } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { summarizeTranscriptAndAudio } from '@/ai/flows/summarize-transcript-audio-flow';
import Link from 'next/link';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';


interface Message {
    sender: 'Eu' | 'Username1' | 'Username2';
    text: string;
}

interface Participant {
    id: string;
    name: string;
    isMuted: boolean;
}

const initialParticipants: Participant[] = [
    { id: 'user-2', name: 'Username1', isMuted: true },
    { id: 'user-3', name: 'Username2', isMuted: false },
];


export default function MeetingsPage() {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [isMeetingActive, setIsMeetingActive] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [summary, setSummary] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);


  useEffect(() => {
    // Stop camera when meeting ends
    if (!isMeetingActive) {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
        videoRef.current.srcObject = null;
      }
      setHasCameraPermission(false);
      setParticipants([]);
      setMessages([]);
      setSummary('');
    } else {
        setParticipants(initialParticipants);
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

  const handleEndMeeting = async () => {
    setIsMeetingActive(false);

    // Simulate generating summary
    setIsGenerating(true);
    try {
        const textContent = messages.map(m => `${m.sender}: ${m.text}`).join('\n');
        // This is a mock audio file for demonstration.
        // In a real app, you would record the meeting audio.
        const mockAudioDataUri = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
        
        const result = await summarizeTranscriptAndAudio({
            transcript: textContent,
            audioDataUri: mockAudioDataUri
        });
        setSummary(result.summary);
    } catch (error) {
        console.error('Error generating summary:', error);
        toast({
            variant: 'destructive',
            title: 'Erro ao Gerar Resumo',
            description: 'Não foi possível gerar o resumo da reunião.'
        });
    } finally {
        setIsGenerating(false);
    }
  };

  const handleToggleMic = () => {
    if (!isMeetingActive) return;
    setIsMicMuted(!isMicMuted);
    toast({
        title: isMicMuted ? 'Microfone Ativado' : 'Microfone Silenciado',
    });
  };

  const handleToggleCamera = () => {
    if (!isMeetingActive || !videoRef.current?.srcObject) return;
    
    const stream = videoRef.current.srcObject as MediaStream;
    const videoTrack = stream.getVideoTracks()[0];
    
    if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraOff(!videoTrack.enabled);
         toast({
            title: !videoTrack.enabled ? 'Câmera Desativada' : 'Câmera Ativada',
        });
    }
  };
  
  const handleInvite = () => {
    toast({
        title: 'Função não implementada',
        description: 'A funcionalidade de convite ainda não foi implementada.',
      });
  }

  const handleSendMessage = () => {
    if (chatInput.trim() && isMeetingActive) {
        const newMessage: Message = {
            sender: 'Eu',
            text: chatInput.trim(),
        }
        setMessages(prev => [...prev, newMessage]);
        setChatInput('');

         // Simulate a reply after a short delay
        setTimeout(() => {
            const replyMessage: Message = {
                sender: 'Username1',
                text: 'Essa é uma resposta automática para fins de demonstração.',
            }
            setMessages(prev => [...prev, replyMessage]);
        }, 1500);
    }
  };

  const VideoPlaceholder = ({name, isMuted, large = false}: {name: string, isMuted: boolean, large?: boolean}) => (
    <div className={cn("bg-card/80 rounded-lg flex flex-col justify-between p-2 aspect-[16/10] relative overflow-hidden border border-primary/20", large ? 'col-span-2' : '')}>
        <div className="flex-1 flex items-center justify-center">
             <Avatar className={cn(large ? "w-24 h-24" : "w-16 h-16", "bg-primary/20 text-primary")}>
                <AvatarFallback className="bg-transparent text-3xl font-bold">
                    {name.charAt(0)}
                </AvatarFallback>
            </Avatar>
        </div>
        <div className="flex justify-between items-center z-10">
            <span className="text-sm font-medium text-foreground/80">{name}</span>
            {isMuted ? <MicOff className="w-4 h-4 text-red-500" /> : <Mic className="w-4 h-4 text-foreground/80" />}
        </div>
        { large && (
            <Button variant="ghost" size="icon" className="absolute top-2 right-2 text-foreground/80 hover:bg-primary/20">
                <Maximize className="w-5 h-5" />
            </Button>
        )}
    </div>
  )


  if (!isMeetingActive && !summary && !isGenerating) {
    return (
        <div className="flex flex-col h-screen bg-background text-foreground">
            <header className="flex items-center justify-between p-4 border-b">
                <div className="flex items-center gap-4">
                    <Link href="/" className="flex items-center gap-2">
                         <svg
                          width="120"
                          height="40"
                          viewBox="0 0 120 40"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-8 w-auto"
                        >
                          <path
                            d="M6.34666 32.22V8.58H13.6333V20.5533H13.8467L22.26 8.58H30.4333L21.3667 20.94L30.74 32.22H22.46L16.2067 23.5133L13.6333 26.56V32.22H6.34666ZM10.5867 12.06V28.74H9.40666V12.06H10.5867Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M36.42 32.22V8.58H43.7067V28.74H52.5V32.22H36.42ZM40.66 12.06V28.74H39.48V12.06H40.66Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M60.4133 32.22V8.58H74.38V12.06H64.6533V18.6H72.3667V21.9H64.6533V28.74H74.7467V32.22H60.4133ZM63.4667 12.06H61.56V28.74H63.4667V12.06Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M80.0959 32.22V8.58H87.3826V32.22H80.0959ZM84.3226 28.74V12.06H83.1426V28.74H84.3226Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M93.3133 32.22V8.58H100.6V32.22H93.3133ZM97.54 28.74V12.06H96.36V28.74H97.54Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M106.343 32.22V8.58H118.25V12.06H110.583V18.6H116.33V21.9H110.583V28.74H118.617V32.22H106.343Z"
                            className="fill-primary"
                          ></path>
                        </svg>
                        <h1 className="text-xl font-semibold hidden sm:block">Reuniões</h1>
                    </Link>
                </div>
                <Link href="/">
                <Button variant="outline">Voltar para o Início</Button>
                </Link>
            </header>
            <main className="flex-1 flex flex-col items-center justify-center text-center p-4">
                <div className="flex flex-col items-center justify-center text-center w-full max-w-md h-auto rounded-lg bg-card p-8 shadow-lg">
                    <Video className="h-20 w-20 mb-6 text-primary" />
                    <h2 className="text-3xl font-bold mb-3">Sua sala de reunião virtual</h2>
                    <p className="max-w-md text-muted-foreground mb-8">Inicie uma nova reunião para ativar sua câmera e começar a colaborar com sua equipe em tempo real.</p>
                     <Button size="lg" onClick={handleStartMeeting} className="w-full max-w-xs text-lg py-6">
                        <Video className="mr-2" /> Iniciar Reunião
                    </Button>
                </div>
            </main>
        </div>
    )
  }

  if (summary || isGenerating) {
    return (
        <div className="flex flex-col h-screen bg-background text-foreground">
             <header className="flex items-center justify-between p-4 border-b">
                <div className="flex items-center gap-4">
                    <Link href="/" className="flex items-center gap-2">
                        <svg
                          width="120"
                          height="40"
                          viewBox="0 0 120 40"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-8 w-auto"
                        >
                          <path
                            d="M6.34666 32.22V8.58H13.6333V20.5533H13.8467L22.26 8.58H30.4333L21.3667 20.94L30.74 32.22H22.46L16.2067 23.5133L13.6333 26.56V32.22H6.34666ZM10.5867 12.06V28.74H9.40666V12.06H10.5867Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M36.42 32.22V8.58H43.7067V28.74H52.5V32.22H36.42ZM40.66 12.06V28.74H39.48V12.06H40.66Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M60.4133 32.22V8.58H74.38V12.06H64.6533V18.6H72.3667V21.9H64.6533V28.74H74.7467V32.22H60.4133ZM63.4667 12.06H61.56V28.74H63.4667V12.06Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M80.0959 32.22V8.58H87.3826V32.22H80.0959ZM84.3226 28.74V12.06H83.1426V28.74H84.3226Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M93.3133 32.22V8.58H100.6V32.22H93.3133ZM97.54 28.74V12.06H96.36V28.74H97.54Z"
                            className="fill-primary"
                          ></path>
                          <path
                            d="M106.343 32.22V8.58H118.25V12.06H110.583V18.6H116.33V21.9H110.583V28.74H118.617V32.22H106.343Z"
                            className="fill-primary"
                          ></path>
                        </svg>
                        <h1 className="text-xl font-semibold hidden sm:block">Resumo da Reunião</h1>
                    </Link>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={() => { setSummary(''); setIsGenerating(false); }}>Nova Reunião</Button>
                    <Link href="/">
                        <Button variant="default">Voltar para o Início</Button>
                    </Link>
                </div>
            </header>
            <main className="flex-1 flex items-center justify-center p-4">
                <Card className="w-full max-w-3xl">
                    <CardHeader>
                        <div className="flex items-center gap-3">
                           <Bot className="w-8 h-8 text-primary"/>
                            <h2 className="text-2xl font-bold">Resumo da Reunião Gerado por IA</h2>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {isGenerating ? (
                            <div className="space-y-4">
                                <Skeleton className="h-4 w-full" />
                                <Skeleton className="h-4 w-full" />
                                <Skeleton className="h-4 w-3/4" />
                                <Skeleton className="h-4 w-full" />
                                <Skeleton className="h-4 w-1/2" />
                            </div>
                        ) : (
                            <div className="prose prose-sm dark:prose-invert max-w-none">
                                <p>{summary}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </main>
        </div>
    )
  }

  return (
    <TooltipProvider>
    <div className="flex flex-col md:flex-row h-screen bg-background text-foreground p-2 sm:p-4 gap-4">
        {/* Main content: Video Grid + Controls */}
        <div className="flex-1 flex flex-col gap-4">
            <main className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* My Video */}
                <div className={cn("bg-card/80 rounded-lg flex flex-col justify-between p-2 aspect-[16/10] relative overflow-hidden border border-primary/50", "col-span-2")}>
                    <div className="flex-1 flex items-center justify-center">
                        {isCameraOff || !hasCameraPermission ? (
                             <Avatar className="w-24 h-24 bg-primary/20 text-primary">
                                <AvatarFallback className="bg-transparent text-3xl font-bold">
                                    E
                                </AvatarFallback>
                            </Avatar>
                        ) : (
                           <video
                                ref={videoRef}
                                className="w-full h-full object-cover rounded-md bg-muted"
                                autoPlay
                                muted
                            />
                        )}
                        {!hasCameraPermission && isMeetingActive && (
                            <div className="absolute inset-0 flex items-center justify-center p-4">
                                <Alert variant="destructive">
                                    <AlertTitle>Acesso à Câmera Necessário</AlertTitle>
                                    <AlertDescription>
                                    Por favor, permita o acesso à câmera para usar este recurso.
                                    </AlertDescription>
                                </Alert>
                            </div>
                        )}
                    </div>
                     <div className="flex justify-between items-center z-10">
                        <span className="text-sm font-medium text-foreground/80">Eu</span>
                        {isMicMuted ? <MicOff className="w-4 h-4 text-red-500" /> : <Mic className="w-4 h-4 text-foreground/80" />}
                    </div>
                    <Button variant="ghost" size="icon" className="absolute top-2 right-2 text-foreground/80 hover:bg-primary/20">
                        <Maximize className="w-5 h-5" />
                    </Button>
                </div>
                
                 {/* Other Participants */}
                 {participants.map(p => <VideoPlaceholder key={p.id} name={p.name} isMuted={p.isMuted} />)}

            </main>
            <footer className="flex items-center justify-center gap-2 sm:gap-4 p-2 bg-card rounded-lg">
                <Tooltip>
                    <TooltipTrigger asChild>
                    <Button size="lg" variant={isMicMuted ? "destructive" : "outline"} onClick={handleToggleMic} className="rounded-full w-14 h-14 sm:w-16 sm:h-16">
                        {isMicMuted ? <MicOff /> : <Mic />}
                    </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>{isMicMuted ? 'Ativar Microfone' : 'Silenciar'}</p>
                    </TooltipContent>
                </Tooltip>
                 <Tooltip>
                    <TooltipTrigger asChild>
                    <Button size="lg" variant={isCameraOff ? "destructive" : "outline"} onClick={handleToggleCamera} className="rounded-full w-14 h-14 sm:w-16 sm:h-16">
                        {isCameraOff ? <VideoOff /> : <Video />}
                    </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>{isCameraOff ? 'Ativar Câmera' : 'Desativar Câmera'}</p>
                    </TooltipContent>
                </Tooltip>
                 <Tooltip>
                    <TooltipTrigger asChild>
                    <Button size="lg" variant="destructive" onClick={handleEndMeeting} className="rounded-full w-14 h-14 sm:w-16 sm:h-16">
                        <PhoneOff />
                    </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>Encerrar Chamada</p>
                    </TooltipContent>
                </Tooltip>
                 <div className="w-px bg-border h-8 mx-2 sm:mx-4"></div>
                 <Tooltip>
                    <TooltipTrigger asChild>
                    <Button size="lg" variant="outline" onClick={handleInvite} className="rounded-full w-14 h-14 sm:w-16 sm:h-16">
                        <UserPlus />
                    </Button>
                    </TooltipTrigger>
                     <TooltipContent>
                        <p>Convidar</p>
                    </TooltipContent>
                </Tooltip>
            </footer>
        </div>

        {/* Sidebar: Chat / Summary */}
        <aside className="w-full md:w-80 lg:w-96 flex flex-col bg-card rounded-lg p-0 gap-3">
             <Tabs defaultValue="chat" className="w-full h-full flex flex-col">
                <TabsList className="grid w-full grid-cols-3 rounded-none rounded-t-lg">
                    <TabsTrigger value="chat"><MessageSquare className="w-4 h-4 mr-2"/>Chat</TabsTrigger>
                    <TabsTrigger value="transcript" disabled><FileText className="w-4 h-4 mr-2"/>Transcrição</TabsTrigger>
                    <TabsTrigger value="summary" disabled><Bot className="w-4 h-4 mr-2"/>Resumo</TabsTrigger>
                </TabsList>
                <TabsContent value="chat" className="flex-1 flex flex-col gap-3 p-3 mt-0">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Chat ({1 + participants.length})</h2>
                        <MessageSquare className="text-primary"/>
                    </div>
                    <ScrollArea className="flex-1 -mr-3 pr-3">
                        <div className="space-y-4">
                        {messages.map((msg, index) => (
                            <div key={index} className="flex flex-col">
                                <span className={cn("text-xs text-muted-foreground mb-1", msg.sender === 'Eu' ? 'text-right' : 'text-left')}>
                                    {msg.sender}
                                </span>
                                <div className={cn('rounded-lg px-3 py-2 max-w-xs break-words', 
                                    msg.sender === 'Eu' ? 'bg-primary/90 text-primary-foreground self-end' 
                                                        : 'bg-primary/20 text-foreground/90 self-start'
                                )}>
                                    <p className="text-sm">{msg.text}</p>
                                </div>
                            </div>
                        ))}
                        {messages.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
                                <MessageSquare className="h-10 w-10 mb-2" />
                                <p className="text-sm">O chat da reunião aparecerá aqui.</p>
                            </div>
                        )}
                        </div>
                    </ScrollArea>
                    <div className="flex items-center gap-2">
                        <Input 
                            placeholder="Escreva aqui..." 
                            className="flex-1 bg-background border-primary/20 focus-visible:ring-primary/50" 
                            value={chatInput} 
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                            disabled={!isMeetingActive}
                        />
                        <Button onClick={handleSendMessage} className="bg-primary/20 text-primary hover:bg-primary/30" disabled={!isMeetingActive}>@</Button>
                    </div>
                </TabsContent>
            </Tabs>
        </aside>
    </div>
    </TooltipProvider>
  );
}
