
'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import {
  LiveKitRoom,
  useChat,
  useRoomContext,
  useTracks,
  GridLayout,
  ParticipantTile,
  RoomAudioRenderer,
  ControlBar,
  Chat,
} from '@livekit/components-react';
import { useToast } from '@/hooks/use-toast';
import { Loader2, PanelRightOpen, PanelRightClose } from 'lucide-react';
import '@livekit/components-styles';
import { summarizeTranscriptAndAudio } from '@/ai/flows/summarize-transcript-audio-flow';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { Track } from 'livekit-client';
import { Button } from './ui/button';
import { useIsMobile } from '@/hooks/use-mobile';

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  onLeave?: () => void;
}

const CustomVideoConference = () => {
  const [isChatOpen, setIsChatOpen] = useState(true);
  const isMobile = useIsMobile();
  const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare]);

  useEffect(() => {
    if (isMobile) {
      setIsChatOpen(false);
    }
  }, [isMobile]);

  return (
    <div className="flex h-full w-full bg-card text-foreground">
      <div className="flex-1 flex flex-col p-4 gap-4">
        <GridLayout tracks={tracks} style={{ height: 'calc(100% - 80px)' }}>
          <ParticipantTile />
        </GridLayout>
        <ControlBar
          controls={{
            microphone: true,
            camera: true,
            screenShare: true,
            chat: false, 
            leave: true,
            fullscreen: true,
          }}
          className="!bg-transparent !justify-center"
        />
      </div>
      {isChatOpen && (
        <div className="w-full md:w-80 lg:w-96 flex flex-col bg-accent/30 border-l border-border h-full">
          <Chat />
        </div>
      )}
      <Button
        onClick={() => setIsChatOpen(!isChatOpen)}
        variant="ghost"
        size="icon"
        className="absolute top-4 right-4 z-10 text-foreground"
      >
        {isChatOpen ? <PanelRightClose /> : <PanelRightOpen />}
      </Button>
    </div>
  );
};

const RoomManager = ({ roomName }: { roomName: string; }) => {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const { chatMessages } = useChat();
  const didSummarize = useRef(false);
  const room = useRoomContext();

  const handleSummarize = useCallback(async () => {
    if (didSummarize.current || !currentUser) return;
    didSummarize.current = true; // Mark as summarizing to prevent duplicates

    const chatTranscript = chatMessages.map((msg) => `${msg.from?.identity}: ${msg.message}`).join('\n');
    
    // Only summarize if there's content
    if (chatTranscript.trim() === '') {
      return;
    }

    toast({ title: 'Gerando resumo da IA...', description: 'Isso pode levar um momento.' });

    try {
      // The AI model can derive context from the transcript alone.
      const result = await summarizeTranscriptAndAudio({
        transcript: chatTranscript,
        audioDataUri: '', // Sending empty as the model will use the transcript primarily.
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
  }, [roomName, currentUser, toast, chatMessages]);

  useEffect(() => {
    // This effect runs when the component mounts and sets up a listener for when it unmounts.
    // The return function is the cleanup function.
    return () => {
      // This will be called when the user leaves the room and the component is about to unmount.
      handleSummarize();
    };
  }, [handleSummarize]);


  return (
    <>
      <CustomVideoConference />
      <RoomAudioRenderer />
    </>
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
      style={{ height: '100%' }}
      onDisconnected={() => onLeave?.()}
    >
      <RoomManager roomName={roomName}/>
    </LiveKitRoom>
  );
}
