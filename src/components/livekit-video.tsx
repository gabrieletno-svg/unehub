
'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  LiveKitRoom,
  useTracks,
  GridLayout,
  ParticipantTile,
  RoomAudioRenderer,
  ControlBar,
  useChat,
} from '@livekit/components-react';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import '@livekit/components-styles';
import { summarizeTranscriptAndAudio } from '@/ai/flows/summarize-transcript-audio-flow';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { Track } from 'livekit-client';

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  onLeave?: () => void;
}

const RoomManager = ({ roomName, onLeave }: { roomName: string, onLeave?: () => void }) => {
    const { toast } = useToast();
    const { currentUser } = useAuth();
    const { chatMessages } = useChat();

    const handleDisconnect = useCallback(async () => {
        if (!currentUser) {
            onLeave?.();
            return;
        }

        const chatTranscript = chatMessages.map((msg) => `${msg.from?.identity}: ${msg.message}`).join('\n');
        
        // Apenas tenta gerar resumo se houver alguma mensagem no chat
        if (chatTranscript.trim() !== '') {
            toast({ title: 'Gerando resumo da IA...', description: 'Isso pode levar um momento.' });
            try {
                // A versão atual da sumarização não usa o áudio, então passamos uma string vazia.
                // Isso pode ser expandido no futuro para gravar o áudio da sala.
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
        
        // Chama a função onLeave para redirecionar o usuário
        onLeave?.();
    }, [roomName, currentUser, toast, chatMessages, onLeave]);

    // O onDisconnected no LiveKitRoom chamará esta função.
    // O retorno deste componente agora só precisa ser a UI.
    const tracks = useTracks(
        [Track.Source.Camera, Track.Source.ScreenShare],
        { onlySubscribed: false }
    );

    return (
        <div className="flex flex-col h-full w-full">
            <GridLayout tracks={tracks} style={{ height: 'calc(100% - 100px)'}}>
                <ParticipantTile />
            </GridLayout>
            <ControlBar 
                variation="minimal"
                controls={{ 
                    microphone: true, 
                    camera: true, 
                    screenShare: true, 
                    chat: true, 
                    leave: () => handleDisconnect(),
                    fullscreen: true,
                }} 
            />
        </div>
    );
};


export default function LiveKitVideo({ roomName, userName, onLeave }: LiveKitVideoProps) {
  const [token, setToken] = useState<string>('');
  const { toast } = useToast();
  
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
      // A lógica de desconexão é agora tratada pelo controle de 'leave' dentro do RoomManager
    >
        <RoomManager roomName={roomName} onLeave={onLeave} />
        <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

