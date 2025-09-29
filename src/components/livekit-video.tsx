'use client';

import {
  useChatCore,
  LayoutContextProvider,
  PreJoin,
} from '@livekit/components-react';
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoConference,
} from '@livekit/components-react';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import '@livekit/components-styles';
import { summarizeTranscriptAndAudio } from '@/ai/flows/summarize-transcript-audio-flow';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { collection, addDoc, Timestamp } from 'firebase/firestore';

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  onLeave?: () => void;
}

// A new component to get chat messages from within the room context
const ChatSummaryHandler = ({ onMessagesFetched }: { onMessagesFetched: (messages: string) => void }) => {
  const { chatMessages } = useChatCore();
  const messagesRef = useRef<string>('');

  useEffect(() => {
    messagesRef.current = chatMessages.map(msg => `${msg.from?.identity}: ${msg.message}`).join('\n');
    onMessagesFetched(messagesRef.current);
  }, [chatMessages, onMessagesFetched]);

  return null;
};


export default function LiveKitVideo({ roomName, userName, onLeave = () => {} }: LiveKitVideoProps) {
  const [token, setToken] = useState<string>('');
  const [preJoin, setPreJoin] = useState(true);
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const chatHistoryRef = useRef<string>('');

  const handleDisconnect = useCallback(async () => {
    const chatHistory = chatHistoryRef.current;
    
    if (!currentUser) {
        onLeave();
        return;
    }

    if (chatHistory.trim() !== '') {
        toast({ title: 'Gerando resumo da IA...', description: 'Isso pode levar um momento.' });
        try {
            // Note: In this version, audio data is not passed. 
            // The summary is based on the chat transcript only.
            const result = await summarizeTranscriptAndAudio({
                transcript: chatHistory,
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
    // Finally, leave the page
    onLeave();
  }, [roomName, toast, currentUser, onLeave]);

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
      style={{ height: '100dvh' }}
      onDisconnected={handleDisconnect}
    >
       {preJoin ? (
        <PreJoin
          defaults={{
            username: userName,
            videoEnabled: true,
            audioEnabled: true,
          }}
          onSubmit={() => setPreJoin(false)}
        />
      ) : (
        <>
            <VideoConference />
            <RoomAudioRenderer />
            <ChatSummaryHandler onMessagesFetched={(messages) => {
                chatHistoryRef.current = messages;
            }}/>
        </>
      )}
    </LiveKitRoom>
  );
}
