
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
  const { toast } = useToast();

  useEffect(() => {
    if (!userName || !roomName) return;

    // Função auto-executável para buscar o token
    (async () => {
      try {
        const response = await fetch(`/api/livekit?room=${roomName}&user=${userName}`);
        if (!response.ok) {
          throw new Error('Falha ao buscar o token de acesso.');
        }
        const data = await response.json();
        setToken(data.token);
      } catch (error: any) {
        console.error('Error fetching LiveKit token:', error);
        toast({
          variant: 'destructive',
          title: 'Erro de Conexão',
          description: error.message || 'Não foi possível se conectar à sala. Tente novamente.',
        });
        // Se falhar, chama a função para sair e voltar à tela anterior.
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
      serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_URL}
      data-lk-theme="default"
      style={{ height: '100dvh' }}
      onDisconnected={onLeave}
      connectOptions={{
        autoSubscribe: true,
      }}
    >
      <VideoConference />
    </LiveKitRoom>
  );
}
