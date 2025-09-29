'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Video, Users, KeyRound } from 'lucide-react';
import LiveKitVideo from '@/components/livekit-video';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function MeetingsPage() {
  const [room, setRoom] = useState('');
  const [user, setUser] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [wsUrl, setWsUrl] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  // Se o estado for para entrar, mas os dados não estiverem lá, resete
  if (isJoining && (!room || !user || !apiKey || !apiSecret || !wsUrl)) {
    setIsJoining(false);
  }

  if (isJoining && room && user && apiKey && apiSecret && wsUrl) {
    return (
      <main className="h-full w-full flex-1">
        <LiveKitVideo 
          roomName={room} 
          userName={user} 
          apiKey={apiKey}
          apiSecret={apiSecret}
          wsUrl={wsUrl}
          onLeave={() => setIsJoining(false)}
        />
      </main>
    );
  }

  const handleJoinMeeting = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !room || !apiKey || !apiSecret || !wsUrl) return;
    setIsJoining(true);
  };

  return (
    <main className="flex-1 flex flex-col items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-lg p-8 shadow-lg">
        <div className="flex flex-col items-center text-center">
          <Video className="h-16 w-16 mb-4 text-primary" />
          <h2 className="text-3xl font-bold mb-2">Entrar na Sala de Reunião</h2>
          <p className="max-w-md text-muted-foreground mb-6">
            Preencha seus dados e as chaves do LiveKit para iniciar.
          </p>
        </div>
        <Alert variant="destructive" className="mb-6 bg-yellow-500/10 border-yellow-500/50 text-yellow-700 dark:text-yellow-400 [&>svg]:text-yellow-500">
            <KeyRound className="h-4 w-4" />
            <AlertTitle>Modo de Diagnóstico</AlertTitle>
            <AlertDescription>
              As chaves inseridas aqui são temporárias e não são salvas. Esta é uma solução para contornar um problema técnico do editor.
            </AlertDescription>
        </Alert>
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

            <div className="space-y-2 text-left">
              <Label htmlFor="wsUrl">LiveKit URL (Host)</Label>
              <Input
                id="wsUrl"
                placeholder="wss://seu-projeto.livekit.cloud"
                value={wsUrl}
                onChange={(e) => setWsUrl(e.target.value)}
                required
                className="bg-input border-border"
              />
            </div>
             <div className="space-y-2 text-left">
              <Label htmlFor="apiKey">LiveKit API Key</Label>
              <Input
                id="apiKey"
                placeholder="APIK..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                required
                className="bg-input border-border"
              />
            </div>
             <div className="space-y-2 text-left">
              <Label htmlFor="apiSecret">LiveKit API Secret</Label>
              <Input
                id="apiSecret"
                type="password"
                placeholder="••••••••••••••••••••••"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                required
                className="bg-input border-border"
              />
            </div>

            <Button size="lg" type="submit" className="w-full text-lg py-6 mt-4" disabled={!user || !room || !apiKey || !apiSecret || !wsUrl}>
              <Users className="mr-2" /> Entrar na Reunião
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
