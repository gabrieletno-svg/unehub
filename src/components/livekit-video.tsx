
'use client';

import { LiveKitRoom, RoomAudioRenderer, VideoConference, useChat } from '@livekit/components-react';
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
  onLeave: () => void;
}

// Este componente contém a UI da reunião e só é renderizado dentro do LiveKitRoom
function MeetingRoom({ roomName, onLeave }: { roomName: string; onLeave: () => void }) {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const [isSummarizing, setIsSummarizing] = useState(false);
  
  // O hook useChat agora está corretamente dentro do contexto da sala
  const { chatMessages } = useChat();


  const handleSummarizeAndLeave = useCallback(async () => {
    const chatHistory = chatMessages.map(msg => `${msg.from?.identity}: ${msg.message}`).join('\n');
    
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
  }, [roomName, toast, currentUser, onLeave, chatMessages]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
       <VideoConference
        chatMessageFormatter={undefined}
        chatMessageDecoder={undefined}
        chatMessageEncoder={undefined}
        SettingsComponent={undefined}
        controlProps={{
          microphone: true,
          camera: true,
          chat: true,
          screenShare: true,
          leave: false, // Vamos usar nossos próprios botões
        }}
       >
        {/* Aqui podemos adicionar componentes customizados por cima da VideoConference se necessário */}
        {/* A barra de controlo customizada fica fora do VideoConference, mas dentro do LiveKitRoom */}
      </VideoConference>
       <div className="lk-control-bar" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, justifyContent: 'center'}}>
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
