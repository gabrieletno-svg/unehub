'use client';

import { ControlBar, LiveKitRoom, useChat, VideoConference } from '@livekit/components-react';
import { useState, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import { BrainCircuit, Loader2, PhoneOff } from 'lucide-react';
import '@livekit/components-styles';
import { summarizeTranscript } from '@/ai/flows/summarize-transcript-flow';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { Button } from './ui/button';
import LiveKitVideo from './livekit-video-instance';


interface LiveKitVideoContainerProps {
  roomName: string;
  userName: string;
  onLeave: () => void;
}

// Este componente contém a UI da reunião e só é renderizado dentro do LiveKitRoom
function MeetingRoom({ roomName, onLeave }: { roomName: string; onLeave: () => void }) {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const [isSummarizing, setIsSummarizing] = useState(false);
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
        await addDoc(collection(db, 'notifications'), {
            uid: currentUser.uid,
            message: `O resumo da sua reunião "${roomName}" está pronto.`,
            href: "/meetings",
            read: false,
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
        chatMessageFormatter={(message) => {
          const date = new Date(message.timestamp);
          return `${date.toLocaleTimeString('pt-BR', {timeStyle: 'short'})} - ${message.from?.name || 'Desconhecido'}: ${message.message}`;
        }}
       >
        <ControlBar
          variation="minimal"
          controls={{
            leave: false,
            camera: true,
            chat: true,
            microphone: true,
            screenShare: true,
          }}
        >
          <div className='flex justify-center w-full gap-4'>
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
      </VideoConference>
    </div>
  );
}

export default function LiveKitVideoContainer({ roomName, userName, onLeave }: LiveKitVideoContainerProps) {
  return (
    <LiveKitVideo roomName={roomName} userName={userName} onLeave={onLeave}>
      <MeetingRoom roomName={roomName} onLeave={onLeave} />
    </LiveKitVideo>
  );
}
