'use client';

import { useEffect, useState } from 'react';
import { LiveKitRoom, VideoConference } from '@livekit/components-react';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import '@livekit/components-styles';

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  onLeave?: () => void;
}

export default function LiveKitVideo({ roomName, userName, onLeave }: LiveKitVideoProps) {
  const [token, setToken] = useState<string>('');
  const { toast } = useToast();

  useEffect(() => {
    if (!userName || !roomName) return;

    (async () => {
      try {
        const response = await fetch(`/api/livekit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            room: roomName,
            username: userName, // O corpo da requisição espera 'username'
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Falha ao buscar o token de acesso.');
        }
        setToken(data.token);
      } catch (error: any) {
        console.error('Error fetching LiveKit token:', error);
        toast({
          variant: 'destructive',
          title: 'Erro de Conexão',
          description: error.message || 'Não foi possível se conectar à sala. Verifique as chaves de API no ambiente.',
        });
        onLeave?.();
      }
    })();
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
      // O serverUrl é lido automaticamente do ambiente no lado do cliente
      serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_URL}
      data-lk-theme="default"
      style={{ height: '100%' }}
      onDisconnected={onLeave}
      connectOptions={{
        autoSubscribe: true,
      }}
    >
      <VideoConference />
    </LiveKitRoom>
  );
}
