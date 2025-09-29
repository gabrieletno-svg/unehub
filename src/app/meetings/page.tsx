'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Video, Users } from 'lucide-react';
import LiveKitVideo from '@/components/livekit-video';

export default function MeetingsPage() {
  const [room, setRoom] = useState('');
  const [user, setUser] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [wsUrl, setWsUrl] = useState('');

  // Efeito para carregar as variáveis de ambiente do lado do cliente
  useEffect(() => {
    // Estas variáveis são apenas para o componente LiveKitVideo funcionar,
    // mas a autenticação real acontece no servidor com as variáveis de ambiente.
    setApiKey(process.env.NEXT_PUBLIC_LIVEKIT_API_KEY || '');
    setApiSecret(process.env.NEXT_PUBLIC_LIVEKIT_API_SECRET || '');
    setWsUrl(process.env.NEXT_PUBLIC_LIVEKIT_URL || '');
  }, []);

  if (isJoining && room && user) {
    return (
      <main className="h-full w-full flex-1">
        <LiveKitVideo 
          roomName={room} 
          userName={user} 
          onLeave={() => setIsJoining(false)}
        />
      </main>
    );
  }

  const handleJoinMeeting = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !room) return;
    setIsJoining(true);
  };

  return (
    <main className="flex-1 flex flex-col items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md p-8 shadow-lg">
        <div className="flex flex-col items-center text-center">
          <Video className="h-16 w-16 mb-4 text-primary" />
          <h2 className="text-3xl font-bold mb-2">Entrar na Reunião</h2>
          <p className="max-w-md text-muted-foreground mb-6">
            Digite seu nome e o nome da sala para iniciar uma videochamada.
          </p>
        </div>
        <CardContent className="p-0">
          <form onSubmit={handleJoinMeeting} className="w-full space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2 text-left">
                  <Label htmlFor="name">Seu Nome</Label>
                  <Input
                    id="name"
                    placeholder="Ex: João"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                    required
                    className="bg-input border-border"
                  />
                </div>
                <div className="space-y-2 text-left">
                  <Label htmlFor="room">Nome da Sala</Label>
                  <Input
                    id="room"
                    placeholder="Ex: Projeto Alpha"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    required
                    className="bg-input border-border"
                  />
                </div>
            </div>

            <Button size="lg" type="submit" className="w-full text-lg py-6 mt-4" disabled={!user || !room}>
              <Users className="mr-2" /> Entrar na Reunião
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
