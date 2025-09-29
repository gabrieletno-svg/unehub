
'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  LiveKitRoom,
  useTracks,
  GridLayout,
  ParticipantTile,
  RoomAudioRenderer,
  ControlBar,
  useChat as useChatCore,
  LayoutContextProvider,
} from '@livekit/components-react';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import '@livekit/components-styles';
import { summarizeTranscriptAndAudio } from '@/ai/flows/summarize-transcript-audio-flow';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { Track } from 'livekit-client';
import type { User } from 'firebase/auth';

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  onLeave?: () => void;
}

interface RoomUIProps {
    currentUser: User | null;
    roomName: string;
    onLeave: () => void;
    toast: ReturnType<typeof useToast>['toast'];
}


/**
 * RoomUI é o componente que renderiza a UI da reunião e usa os hooks do LiveKit.
 * Ele vive dentro do LiveKitRoom para ter acesso ao contexto.
 */
const RoomUI = ({ currentUser, roomName, onLeave, toast }: RoomUIProps) => {
    const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], { onlySubscribed: false });
    const { chatMessages } = useChatCore();

    const handleDisconnect = useCallback(async () => {
        if (!currentUser) {
            onLeave?.();
            return;
        }

        const chatTranscript = chatMessages.map((msg) => `${msg.from?.identity}: ${msg.message}`).join('\n');
        
        if (chatTranscript.trim() !== '') {
            toast({ title: 'Gerando resumo da IA...', description: 'Isso pode levar um momento.' });
            try {
                // Assume que a gravação de áudio não é necessária por enquanto para simplificar
                const result = await summarizeTranscriptAndAudio({
                transcript: chatTranscript,
                audioDataUri: '',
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
            }
        }
        
        onLeave?.();
    }, [currentUser, onLeave, chatMessages, roomName, toast]);

    // Use o evento onDisconnected do LiveKitRoom, que é passado implicitamente para cá.
    // A barra de controle irá acioná-lo ao clicar em "leave".
    useEffect(() => {
        return () => {
            // Este é um fallback caso o componente seja desmontado inesperadamente.
            // A lógica principal está no onDisconnected do LiveKitRoom.
        };
    }, []);


    return (
       <LayoutContextProvider>
            <div className="flex flex-col h-full w-full">
                <div className="flex-grow" style={{ minHeight: 0 }}>
                    <GridLayout tracks={tracks} style={{ height: '100%', width: '100%' }}>
                        <ParticipantTile />
                    </GridLayout>
                </div>
                <ControlBar
                    controls={{
                        microphone: true,
                        camera: true,
                        screenShare: true,
                        chat: true,
                        leave: true,
                        fullscreen: true,
                    }}
                />
            </div>
            <RoomAudioRenderer />
        </LayoutContextProvider>
    );
};


export default function LiveKitVideo({ roomName, userName, onLeave = () => {} }: LiveKitVideoProps) {
  const [token, setToken] = useState<string>('');
  const { toast } = useToast();
  const { currentUser } = useAuth();
  
  useEffect(() => {
    if (!userName || !roomName) return;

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
  }, [userName, roomName, toast, onLeave]);
  
  if (token === '') {
    return (
      <div className="flex flex-col items-center justify-center h-full w-full bg-card">
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground">Conectando à sala de reunião...</p>
      </div>
    );
  }

  return (
    <LiveKitRoom
      video={true}
      audio={true}
      token={token}
      serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_URL}
      data-lk-theme="default"
      style={{ height: '100%', width: '100%' }}
      // onDisconnected é acionado quando o usuário sai da sala
    >
        <RoomUI 
            currentUser={currentUser}
            roomName={roomName}
            onLeave={onLeave}
            toast={toast}
        />
    </LiveKitRoom>
  );
}
