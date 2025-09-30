'use client';

import { LiveKitRoom, RoomAudioRenderer, VideoConference, useChat, ControlBar } from '@livekit/components-react';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { BrainCircuit, Loader2, LogOut } from 'lucide-react';
import '@livekit/components-styles';
import { summarizeTranscript } from '@/ai/flows/summarize-transcript-flow';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { Button } from './ui/button';

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  onLeave?: () => void;
}

// Este componente contém a UI da reunião e só é renderizado dentro do LiveKitRoom
function MeetingRoom({ roomName, onLeave }: { roomName: string, onLeave: () => void }) {
  const { chatMessages } = useChat();
  const { toast } = useToast();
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
           variant: 'destructive',
           title: 'Chat Vazio',
           description: 'Não é possível gerar um resumo de uma conversa vazia.'
        });
      onLeave();
      return;
    }
    
    setIsSummarizing(true);
    toast({ title: 'Gerando resumo da IA...', description: 'Isso pode levar um momento.' });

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
    <>
      <VideoConference chatTogglePosition="right">
         <ControlBar
          variation="minimal"
          controls={{
            microphone: true,
            camera: true,
            screenShare: true,
            chat: true,
          }}
        />
      </VideoConference>
      <div className="absolute bottom-4 right-4 z-50 flex gap-2">
           <Button onClick={onLeave} variant="destructive" className="flex items-center gap-2">
                <LogOut className="w-4 h-4"/> Sair
           </Button>
           <Button onClick={handleSummarizeAndLeave} disabled={isSummarizing} className="bg-primary/90 hover:bg-primary text-primary-foreground">
               {isSummarizing ? (
                   <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Gerando...
                   </>
               ) : (
                   <>
                    <BrainCircuit className="mr-2 h-4 w-4"/> Sair e Gerar Resumo
                   </>
               )}
           </Button>
      </div>
      <RoomAudioRenderer />
    </>
  );
}


export default function LiveKitVideo({ roomName, userName, onLeave = () => {} }: LiveKitVideoProps) {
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
      className="h-full w-full"
      onDisconnected={onLeave} 
    >
      <MeetingRoom roomName={roomName} onLeave={onLeave} />
    </LiveKitRoom>
  );
}
