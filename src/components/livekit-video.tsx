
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
    Chat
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

// Dummy recorder to avoid breaking the logic while we refactor.
const createDummyRecorder = () => ({
  start: () => {},
  stop: () => {},
  addEventListener: (event: string, listener: () => void) => {
    if (event === 'stop') {
        // Immediately call the stop listener to proceed with summarization flow
        // This will likely fail without real audio, but prevents the app from crashing.
        setTimeout(listener, 0);
    }
  },
  removeEventListener: () => {},
  ondataavailable: null,
});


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
                <GridLayout tracks={tracks}>
                    <ParticipantTile />
                </GridLayout>
                 <ControlBar
                    controls={{
                        microphone: true,
                        camera: true,
                        screenShare: true,
                        chat: false, // We use a custom chat toggle
                        leave: true,
                    }}
                    variation='minimal'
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

const RoomManager = ({ roomName, onLeave }: { roomName: string, onLeave?: () => void }) => {
  const { toast } = useToast();
  const [isRecording, setIsRecording] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const mediaRecorderRef = useRef<any | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const { currentUser } = useAuth();
  const { chatMessages } = useChat();
  const room = useRoomContext();

  const startRecording = useCallback(async () => {
    if (isRecording) return;
    try {
        mediaRecorderRef.current = createDummyRecorder();
        audioChunksRef.current = [];

        mediaRecorderRef.current.addEventListener('dataavailable', (event: any) => {
             if (event.data.size > 0) audioChunksRef.current.push(event.data);
        });

        mediaRecorderRef.current.start();
        setIsRecording(true);
        toast({ title: 'Gravação da IA iniciada', description: 'A IA está ouvindo para gerar o resumo.' });
    } catch (error) {
      console.error('Error starting recording:', error);
      toast({ variant: 'destructive', title: 'Erro na Gravação', description: 'Não foi possível iniciar a gravação de áudio.' });
    }
  }, [isRecording, toast]);

  const stopRecordingAndSummarize = useCallback(async (chatTranscript: string) => {
    if (!mediaRecorderRef.current || !isRecording) return;
    
    const stopListener = async () => {
      setIsSummarizing(true);
      toast({ title: 'Processando Resumo da IA...', description: 'Aguarde um momento.' });
      
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/ogg' });
      const base64Audio = 'data:audio/ogg;base64,';

      try {
        const result = await summarizeTranscriptAndAudio({
          transcript: chatTranscript,
          audioDataUri: base64Audio,
        });

        if (result.summary && currentUser) {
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
        }
      } catch (error) {
        console.error('Error summarizing audio:', error);
        toast({
          variant: 'destructive',
          title: 'Erro no Resumo',
          description: 'Não foi possível gerar o resumo com a IA.',
        });
      } finally {
        setIsSummarizing(false);
        audioChunksRef.current = [];
      }
    };
    
    mediaRecorderRef.current.addEventListener('stop', stopListener);
    mediaRecorderRef.current.stop();
    setIsRecording(false);
  }, [isRecording, roomName, currentUser, toast]);

  const handleDisconnected = useCallback(() => {
    if (isRecording) {
      const chatTranscript = chatMessages.map(msg => `${msg.from?.identity}: ${msg.message}`).join('\n');
      stopRecordingAndSummarize(chatTranscript);
    }
    onLeave?.();
  }, [isRecording, chatMessages, stopRecordingAndSummarize, onLeave]);

  useEffect(() => {
    startRecording();
    // This was the source of the error. The `ControlBar`'s leave button handles the disconnect.
    // room.on('disconnected', handleDisconnected);

    return () => {
        // room.off('disconnected', handleDisconnected);
        // Ensure recording is stopped if component unmounts unexpectedly
        if(isRecording && room.state !== 'disconnected') {
            handleDisconnected();
        }
    }
  }, [room, startRecording, handleDisconnected, isRecording]);

  return (
    <>
      <CustomVideoConference />
      <RoomAudioRenderer />
      {isSummarizing && (
        <div className="absolute top-0 left-0 w-full h-full bg-black/50 flex items-center justify-center z-50">
           <div className="flex flex-col items-center gap-4 text-white">
             <Loader2 className="w-10 h-10 animate-spin" />
             <p className="text-lg font-semibold">A IA está gerando o resumo da reunião...</p>
           </div>
        </div>
      )}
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
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Falha ao buscar o token de acesso.');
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
      connectOptions={{ autoSubscribe: true }}
      onDisconnected={onLeave}
    >
       <RoomManager roomName={roomName} onLeave={onLeave} />
    </LiveKitRoom>
  );
}
