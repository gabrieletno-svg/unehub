'use client';

import { LiveKitRoom } from '@livekit/components-react';
import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import '@livekit/components-styles';

interface LiveKitVideoProps {
  roomName: string;
  userName: string;
  onLeave: () => void;
  children: React.ReactNode;
}

export default function LiveKitVideo({ roomName, userName, onLeave, children }: LiveKitVideoProps) {
  const [token, setToken] = useState<string>('');
  const { toast } = useToast();

  useEffect(() => {
    if (!userName || !roomName) {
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

  }, [userName, roomName, onLeave, toast]);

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
        {children}
      </LiveKitRoom>
    </div>
  );
}
