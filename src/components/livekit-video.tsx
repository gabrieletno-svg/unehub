
'use client';

import { LiveKitRoom, RoomAudioRenderer, GridLayout, useTracks } from '@livekit/components-react';
import { Track } from 'livekit-client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { BrainCircuit, Loader2, PhoneOff } from 'lucide-react';
import '@livekit/components-styles';
import { summarizeTranscript } from '@/ai/flows/summarize-transcript-flow';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { Button } from './ui/button';
import { useChat } from '@livekit/components-react';
import { ControlBar } from '@livekit/components-react';
import { Chat } from '@livekit/components-react';

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  isActive: boolean;
  onLeave: () => void;
}

// Este componente contém a UI da reunião e só é renderizado dentro do LiveKitRoom
function MeetingRoom({ roomName, onLeave }: { roomName: string; onLeave: () => void }) {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const [isSummarizing, setIsSummarizing] = useState(false);
  const chatMessagesRef = useRef<any[]>([]);

  const onChatMessages = useCallback((messages: any[]) => {
    chatMessagesRef.current = messages;
  }, []);

  useChat({ onMessages: onChatMessages });
  
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  const handleSummarizeAndLeave = useCallback(async () => {
    const chatHistory = chatMessagesRef.current.map(msg => `${msg.from?.identity}: ${msg.message}`).join('\n');
    
    if (!currentUser) {
      onLeave();
      return;
    }

    if (chatHistory.trim() === '') {
       toast({ 
           title: 'Chat Vazio',
           description: 'Não há mensagens para gerar um resumo. Saindo da sala.'
        });
      onLeave();
      return;
    }
    
    setIsSummarizing(true);
    toast({ title: 'Gerando resumo da IA...', description: 'Isso pode levar um momento. A sala será encerrada em seguida.' });

    try {
      const result = await summarizeTranscript({
        transcript: chatHistory,
      });

      if (result.summary) {
        await addDoc(collection(db, 'summaries'), {
          uid: currentUser.uid,
          roomName: roomName,
          summary: result.summary,
          createdAt: Timestamp.now(),
        });
        toast({
          title: 'Resumo da IA Salvo!',
          description: 'Você pode encontrá-lo na página de Reuniões.',
        });
      } else {
        throw new Error('O resumo da IA veio vazio.');
      }
    } catch (error) {
      console.error('Erro ao sumarizar a conversa:', error);
      toast({
        variant: 'destructive',
        title: 'Erro no Resumo',
        description: 'A IA não conseguiu gerar o resumo da conversa.',
      });
    } finally {
      setIsSummarizing(false);
      onLeave();
    }
  }, [roomName, toast, currentUser, onLeave]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center p-4">
        <div className="flex-1 w-full h-full">
             <GridLayout tracks={tracks} className="h-full w-full">
                {/* O GridLayout renderiza automaticamente os ParticipantTiles */}
            </GridLayout>
        </div>
        <ControlBar
            variation="minimal"
            controls={{
                microphone: true,
                camera: true,
                screenShare: true,
                chat: true,
                leave: false, // Desabilitamos o botão padrão de sair
            }}
        >
            <div className="flex w-full items-center justify-center gap-4">
                 <Button onClick={onLeave} variant="destructive" className="flex items-center gap-2 rounded-full px-4 py-2 h-auto text-base">
                    <PhoneOff className="w-5 h-5"/> 
                    <span className="hidden sm:inline">Sair</span>
               </Button>
               <Button onClick={handleSummarizeAndLeave} disabled={isSummarizing} className="bg-primary/90 hover:bg-primary text-primary-foreground rounded-full px-4 py-2 h-auto text-base">
                   {isSummarizing ? (
                       <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> <span className="hidden sm:inline">Gerando...</span>
                       </>
                   ) : (
                       <>
                        <BrainCircuit className="mr-2 h-5 w-5"/> <span className="hidden sm:inline">Sair e Gerar Resumo</span>
                       </>
                   )}
               </Button>
            </div>
        </ControlBar>
        <RoomAudioRenderer />
        <Chat />
    </div>
  );
}


export default function LiveKitVideo({ roomName, userName, isActive, onLeave }: LiveKitVideoProps) {
  const [token, setToken] = useState<string>('');
  const { toast } = useToast();

  useEffect(() => {
    if (!isActive || !userName || !roomName) {
      setToken('');
      return;
    }

    let isCancelled = false;

    const fetchToken = async () => {
      try {
        const response = await fetch(`/api/livekit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ room: roomName, username: userName }),
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || 'Falha ao buscar o token de acesso.');
        }
        const data = await response.json();
        if (!isCancelled) {
          setToken(data.token);
        }
      } catch (error: any) {
        if (!isCancelled) {
          console.error('Error fetching LiveKit token:', error);
          toast({
            variant: 'destructive',
            title: 'Erro de Conexão',
            description: error.message || 'Não foi possível se conectar à sala.',
          });
          onLeave();
        }
      }
    };

    fetchToken();
    
    return () => {
      isCancelled = true;
    }

  }, [isActive, userName, roomName, onLeave, toast]);

  if (!isActive) {
    return null;
  }

  if (token === '') {
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground">Conectando à sala de reunião...</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-card">
      <LiveKitRoom
        video={true}
        audio={true}
        token={token}
        serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_URL}
        data-lk-theme="default"
        className="h-full w-full"
        onDisconnected={onLeave} 
      >
        <MeetingRoom roomName={roomName} onLeave={onLeave} />
      </LiveKitRoom>
    </div>
  );
}
