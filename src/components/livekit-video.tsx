'use client';

import { useEffect, useState } from 'react';
import {
  LiveKitRoom,
  VideoConference,
} from '@livekit/components-react';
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
  const [wsUrl, setWsUrl] = useState<string>('');
  const { toast } = useToast();

  useEffect(() => {
    if (!userName || !roomName) return;

    (async () => {
      try {
        const response = await fetch(`/api/livekit?room=${roomName}&user=${userName}`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Falha ao buscar o token de acesso.');
        }
        setToken(data.token);
        setWsUrl(data.wsUrl);
      } catch (error: any) {
        console.error('Error fetching LiveKit token:', error);
        toast({
          variant: 'destructive',
          title: 'Erro de Conexão',
          description: error.message || 'Não foi possível se conectar à sala. Verifique suas chaves de API.',
        });
        onLeave?.();
      }
    })();
  }, [userName, roomName, toast, onLeave]);

  if (token === '' || wsUrl === '') {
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
      serverUrl={wsUrl}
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
