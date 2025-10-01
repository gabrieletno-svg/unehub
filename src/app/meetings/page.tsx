
'use client';

import React, { useState, useCallback, Suspense } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Video, Users, BrainCircuit, Trash2, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { db } from '@/lib/firebase';
import { doc, deleteDoc } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useSummaries } from '@/hooks/use-summaries';
import { useMeeting } from '@/context/meeting-context';

const LiveKitVideo = React.lazy(() => import('@/components/livekit-video'));


export default function MeetingsPage() {
  const [room, setRoom] = useState('');
  const [user, setUser] = useState('');
  const { isInMeeting, setIsInMeeting } = useMeeting();
  
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const { isLoading, groupedSummaries } = useSummaries();

  const handleLeave = useCallback(() => {
    setIsInMeeting(false);
  }, [setIsInMeeting]);

  const handleDeleteSummary = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este resumo?')) return;
    try {
      await deleteDoc(doc(db, 'summaries', id));
      toast({ title: 'Resumo excluído com sucesso.' });
    } catch (error) {
      console.error('Error deleting summary:', error);
      toast({ variant: 'destructive', title: 'Erro ao excluir resumo.' });
    }
  };


  const handleJoinMeeting = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !room) return;
    setIsInMeeting(true);
  };

  return (
    <>
      <Suspense fallback={
        <div className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">A carregar a sala de reunião...</p>
        </div>
      }>
        {isInMeeting && (
          <LiveKitVideo
              roomName={room}
              userName={user}
              onLeave={handleLeave}
          />
        )}
      </Suspense>
      <div className="flex-1 flex flex-col items-center justify-start p-4 md:p-6 lg:p-8 space-y-8">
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

        <Card className="w-full max-w-4xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <BrainCircuit className="w-6 h-6 text-primary" />
              <CardTitle>Resumos de Reuniões (IA)</CardTitle>
            </div>
            <CardDescription>
              Aqui ficam os resumos inteligentes gerados pela IA após cada reunião.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
            ) : Object.keys(groupedSummaries).length === 0 ? (
              <Alert variant="default" className="border-dashed">
                <BrainCircuit className="h-4 w-4" />
                <AlertTitle>Nenhum resumo ainda</AlertTitle>
                <AlertDescription>
                  Após sua primeira reunião, o resumo gerado pela IA aparecerá aqui.
                </AlertDescription>
              </Alert>
            ) : (
              <Accordion type="multiple" className="w-full">
                {Object.entries(groupedSummaries).map(([roomName, summariesInRoom]) => (
                  <AccordionItem value={roomName} key={roomName}>
                    <AccordionTrigger className="text-lg font-semibold">{roomName}</AccordionTrigger>
                    <AccordionContent className="space-y-4 pt-2">
                      {summariesInRoom.map((summary) => (
                        <div key={summary.id} className="p-4 rounded-lg bg-accent/50 group">
                            <div className="flex justify-between items-start">
                              <p className="text-xs text-muted-foreground">
                                  Gerado em: {summary.createdAt.toDate().toLocaleString('pt-BR')}
                              </p>
                              <Button variant="ghost" size="icon" className="w-7 h-7 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => handleDeleteSummary(summary.id)}>
                                  <Trash2 className="w-4 h-4 text-destructive"/>
                              </Button>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">{summary.summary}</p>
                        </div>
                      ))}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
