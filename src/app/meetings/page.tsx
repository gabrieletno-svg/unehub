
'use client';

import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Video, Users, BrainCircuit, Trash2, Send, Loader2 } from 'lucide-react';
import { doc, deleteDoc, addDoc, collection, Timestamp } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useSummaries } from '@/hooks/use-summaries';
import { useMeeting } from '@/context/meeting-context';
import { useUser, useFirebase } from '@/firebase';
import { useRouter } from 'next/navigation';

export default function MeetingsPage() {
  const [room, setRoom] = useState('');
  const [userName, setUserName] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [isSending, setIsSending] = useState<string | null>(null); // Armazena o ID do resumo sendo enviado

  const { joinMeeting } = useMeeting();
  const { toast } = useToast();
  const { isLoading, groupedSummaries } = useSummaries();
  const { user: currentUser } = useUser();
  const { firestore: db } = useFirebase();
  const router = useRouter();

  const handleDeleteSummary = useCallback(async (id: string) => {
    if (!db) return;
    try {
      await deleteDoc(doc(db, 'summaries', id));
      toast({ title: 'Resumo excluído com sucesso.' });
    } catch (error) {
      console.error('Error deleting summary:', error);
      toast({ variant: 'destructive', title: 'Erro ao excluir resumo.', description: 'Tente novamente mais tarde.' });
    }
  }, [db, toast]);

  const handleSendToNotes = useCallback(async (summaryText: string, summaryId: string) => {
    if (!currentUser || !db) {
        toast({ variant: 'destructive', title: 'Ação bloqueada', description: 'Você precisa estar logado para realizar esta ação.' });
        return;
    }
    setIsSending(summaryId);
    try {
        await addDoc(collection(db, "notes"), {
            uid: currentUser.uid,
            content: summaryText,
            category: 'Reunião',
            createdAt: Timestamp.now(),
        });
        toast({ title: 'Resumo enviado para as Notas!'});
        router.push('/notes');
    } catch (error) {
        console.error('Error sending summary to notes:', error);
        toast({ variant: 'destructive', title: 'Erro ao enviar para as Notas.', description: 'Tente novamente mais tarde.' });
    } finally {
        setIsSending(null);
    }
  }, [currentUser, db, router, toast]);

  const handleJoinMeeting = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userName.trim() || !room.trim()) return;
    setIsJoining(true);
    joinMeeting({ roomName: room, userName: userName });
    // O estado de carregamento é efetivamente gerido pelo contexto da reunião
  }, [userName, room, joinMeeting]);

  return (
    <>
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
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    required
                    className="bg-input border-border"
                    disabled={isJoining}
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
                    disabled={isJoining}
                  />
                </div>
              </div>

              <Button size="lg" type="submit" className="w-full text-lg py-6 mt-4" disabled={!userName.trim() || !room.trim() || isJoining}>
                {isJoining ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Users className="mr-2" />} 
                {isJoining ? 'A entrar...' : 'Entrar na Reunião'}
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
              Aqui ficam os resumos inteligentes gerados pela IA após cada reunião. Use o chat durante a chamada para anotar pontos-chave.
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
                              <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => handleSendToNotes(summary.summary, summary.id)} disabled={isSending === summary.id}>
                                    {isSending === summary.id ? <Loader2 className="w-4 h-4 animate-spin"/> : <Send className="w-4 h-4 text-primary"/>}
                                </Button>
                                <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => handleDeleteSummary(summary.id)}>
                                    <Trash2 className="w-4 h-4 text-destructive"/>
                                </Button>
                              </div>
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

    