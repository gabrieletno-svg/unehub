
'use client';

import { LiveKitRoom, RoomAudioRenderer, VideoConference, useChat, ControlBar, GridLayout, Chat, useTracks } from '@livekit/components-react';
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

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  isActive: boolean;
  onLeave?: () => void;
}

// Este componente contém a UI da reunião e só é renderizado dentro do LiveKitRoom
function MeetingRoom({ roomName, onLeave, onSummarizeAndLeave, isSummarizing }: { roomName: string, onLeave: () => void, onSummarizeAndLeave: () => void, isSummarizing: boolean }) {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-4">
        <GridLayout tracks={tracks} className="flex-1">
            {/* O GridLayout renderiza automaticamente os ParticipantTiles */}
        </GridLayout>
        <ControlBar
          variation="minimal"
          controls={{
            microphone: true,
            camera: true,
            screenShare: true,
            chat: true,
          }}
        >
            <ControlBar.DeviceSelector variation="minimal" />
            <div className="flex items-center justify-center gap-2">
                 <Button onClick={onLeave} variant="destructive" size="lg" className="flex items-center gap-2 rounded-full px-6 py-3 text-base">
                    <PhoneOff className="w-5 h-5"/> Sair
               </Button>
               <Button onClick={onSummarizeAndLeave} disabled={isSummarizing} size="lg" className="bg-primary/90 hover:bg-primary text-primary-foreground rounded-full px-6 py-3 text-base">
                   {isSummarizing ? (
                       <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Gerando...
                       </>
                   ) : (
                       <>
                        <BrainCircuit className="mr-2 h-5 w-5"/> Sair e Gerar Resumo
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


export default function LiveKitVideo({ roomName, userName, isActive, onLeave = () => {} }: LiveKitVideoProps) {
  const [token, setToken] = useState<string>('');
  const { toast } = useToast();
  const { chatMessages } = useChat();
  const { currentUser } = useAuth();
  const [isSummarizing, setIsSummarizing] = useState(false);
  const chatHistoryRef = useRef<string>('');


  // Atualiza a referência do histórico de chat sempre que as mensagens mudam
  useEffect(() => {
    chatHistoryRef.current = chatMessages.map(msg => `${msg.from?.identity}: ${msg.message}`).join('\n');
  }, [chatMessages]);

  const handleSummarizeAndLeave = useCallback(async () => {
    const chatHistory = chatHistoryRef.current;
    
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

  useEffect(() => {
    if (!isActive || !userName || !roomName) {
      setToken('');
      return;
    }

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
        setToken(data.token);
      } catch (error: any) {
        console.error('Error fetching LiveKit token:', error);
        toast({
          variant: 'destructive',
          title: 'Erro de Conexão',
          description: error.message || 'Não foi possível se conectar à sala.',
        });
        onLeave?.();
      }
    };

    fetchToken();
  }, [isActive, userName, roomName, toast, onLeave]);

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
        <MeetingRoom roomName={roomName} onLeave={onLeave} onSummarizeAndLeave={handleSummarizeAndLeave} isSummarizing={isSummarizing} />
      </LiveKitRoom>
    </div>
  );
}
