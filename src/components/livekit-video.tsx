
'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoConference,
  useChatCore,
  RoomContext,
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

const RoomManager = ({ roomName, onLeave }: { roomName: string, onLeave: () => void }) => {
    const { chatMessages } = useChatCore();
    const { toast } = useToast();
    const { currentUser } = useAuth();
  
    const handleDisconnect = useCallback(async () => {
      if (!currentUser) {
        onLeave();
        return;
      }
      
      const chatHistory = chatMessages.map(msg => `${msg.from?.identity}: ${msg.message}`).join('\\n');
  
      if (chatHistory.trim() !== '') {
        toast({ title: 'Gerando resumo da IA...', description: 'Isso pode levar um momento.' });
        try {
          const result = await summarizeTranscriptAndAudio({
            transcript: chatHistory,
            audioDataUri: '', // Audio recording is not implemented in this version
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
      
      onLeave();
    }, [currentUser, onLeave, roomName, toast, chatMessages]);
    
    // This hook is used to get the room object and attach the disconnect handler
    useEffect(() => {
        // Dummy effect to show this component is inside the Room context
    }, [handleDisconnect]);
  
    return null; // This component does not render anything itself
};


export default function LiveKitVideo({ roomName, userName, onLeave = () => {} }: LiveKitVideoProps) {
  const [token, setToken] = useState<string>('');
  const { toast } = useToast();
  
  const handleDisconnect = useCallback(async (chatHistory: string) => {
    // This function will be passed to onDisconnected and is responsible for AI summary
    // The onLeave call is now separate.
    const { currentUser } = useAuth(); // We can't use useAuth at top level for this
    
    if (!currentUser) {
        return;
    }

    if (chatHistory.trim() !== '') {
        toast({ title: 'Gerando resumo da IA...', description: 'Isso pode levar um momento.' });
        try {
            const result = await summarizeTranscriptAndAudio({
                transcript: chatHistory,
                audioDataUri: '', // Audio recording is not implemented in this version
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
  }, [roomName, toast]);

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
      onDisconnected={() => {
        // The main onDisconnected only handles leaving the page
        onLeave();
      }}
    >
        {/* Pass onLeave to the context provider */}
        <RoomContext.Provider value={{ onLeave }}>
            <VideoConference />
        </RoomContext.Provider>
        <RoomAudioRenderer />
    </LiveKitRoom>
  );
}
