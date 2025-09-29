
'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Video, Users } from 'lucide-react';
import LiveKitVideo from '@/components/livekit-video';

export default function MeetingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomNameParam = searchParams.get('room');

  const [room, setRoom] = useState(roomNameParam || '');
  const [user, setUser] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  // If room and user are set, we are in a meeting
  if (room && user) {
    return (
      <main className="h-full w-full">
        <LiveKitVideo roomName={room} userName={user} onLeave={() => {
            router.push('/meetings');
            setRoom('');
            setUser('');
        }} />
      </main>
    );
  }

  const handleJoinMeeting = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !room) return;
    setIsJoining(true);
    // The component will re-render into the meeting room
  };


  return (
    <main className="flex-1 flex flex-col items-center justify-center p-4">
      <div className="flex flex-col items-center justify-center text-center w-full max-w-md h-auto rounded-lg bg-card p-8 shadow-lg">
        <Video className="h-16 w-16 mb-4 text-primary" />
        <h2 className="text-3xl font-bold mb-2">Entrar na Sala de Reunião</h2>
        <p className="max-w-md text-muted-foreground mb-8">
          Digite seu nome e o nome da sala para iniciar ou entrar em uma videochamada.
        </p>

        <form onSubmit={handleJoinMeeting} className="w-full space-y-6">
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
          <Button size="lg" type="submit" className="w-full text-lg py-6" disabled={isJoining}>
            <Users className="mr-2" /> {isJoining ? 'Entrando...' : 'Entrar na Reunião'}
          </Button>
        </form>
      </div>
    </main>
  );
}