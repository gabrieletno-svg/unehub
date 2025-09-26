'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Video, Mic } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { summarizeTranscript } from '@/ai/flows/summarize-transcript-flow';
import Link from 'next/link';

export default function MeetingsPage() {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState(false);
  const [isMeetingActive, setIsMeetingActive] = useState(false);
  const [summary, setSummary] = useState('');
  const [transcript, setTranscript] = useState('');
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);

  useEffect(() => {
    // Stop camera when meeting ends
    if (!isMeetingActive && videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
      setHasCameraPermission(false);
    }
  }, [isMeetingActive]);

  const handleStartMeeting = async () => {
    setIsMeetingActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
      });
      setHasCameraPermission(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      setHasCameraPermission(false);
      setIsMeetingActive(false);
      toast({
        variant: 'destructive',
        title: 'Acesso à Câmera Negado',
        description:
          'Por favor, habilite a permissão da câmera nas configurações do seu navegador para usar este aplicativo.',
      });
    }
  };

  const handleGenerateSummary = async () => {
    if (!transcript) {
      toast({
        variant: 'destructive',
        title: 'Transcrição vazia',
        description: 'Por favor, insira uma transcrição para gerar um resumo.',
      });
      return;
    }
    setIsLoadingSummary(true);
    setSummary('');
    try {
      const result = await summarizeTranscript({ transcript });
      setSummary(result.summary);
    } catch (error) {
      console.error('Error generating summary:', error);
      toast({
        variant: 'destructive',
        title: 'Erro ao Gerar Resumo',
        description: 'Ocorreu um erro ao tentar gerar o resumo. Tente novamente.',
      });
    } finally {
      setIsLoadingSummary(false);
    }
  };
  
  const handleInvite = () => {
    toast({
        title: 'Função não implementada',
        description: 'A funcionalidade de convite ainda não foi implementada.',
      });
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6">
       <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Reuniões</h1>
          <p className="text-muted-foreground">Inicie ou agende suas reuniões.</p>
        </div>
         <Link href="/">
           <Button variant="outline">Voltar para o Início</Button>
         </Link>
      </div>

      <Card className="bg-card border-card">
        <CardHeader>
          <CardTitle>Resumo da Reunião (IA)</CardTitle>
          <CardDescription>
            Inicie uma vídeo chamada ou cole a transcrição para obter um
            resumo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative space-y-4">
                {isMeetingActive ? (
                <video
                    ref={videoRef}
                    className="w-full aspect-video rounded-md bg-muted"
                    autoPlay
                    muted
                />
                ) : (
                <div className="flex flex-col items-center justify-center w-full aspect-video rounded-md bg-muted text-muted-foreground">
                    <Video className="h-12 w-12" />
                    <p>Sua câmera está desligada</p>
                </div>
                )}
                {!hasCameraPermission && isMeetingActive && (
                <Alert variant="destructive">
                    <AlertTitle>Acesso à Câmera Necessário</AlertTitle>
                    <AlertDescription>
                    Por favor, permita o acesso à câmera para usar este
                    recurso.
                    </AlertDescription>
                </Alert>
                )}
            </div>
            <div className="space-y-4">
                <Textarea
                placeholder="A transcrição da sua reunião aparecerá aqui..."
                className="min-h-[150px] md:min-h-[225px]"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                readOnly
                />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
              {!isMeetingActive ? (
                <Button onClick={handleStartMeeting}>
                    <Video className="mr-2" /> Iniciar Reunião
                </Button>
                ) : (
                <Button onClick={() => setIsMeetingActive(false)} variant="destructive">
                    Encerrar Reunião
                </Button>
                )}
                <Button variant="outline" onClick={handleInvite}>Convidar</Button>
                <Button onClick={handleGenerateSummary} disabled={isLoadingSummary || !transcript}>
                {isLoadingSummary ? 'Gerando...' : 'Gerar Resumo'}
                </Button>
                <Button variant="outline"><Mic className="mr-2" /> Gravar Áudio</Button>
          </div>

          {summary && (
            <Card className="bg-accent/50 border-border">
                <CardHeader>
                <CardTitle className="text-lg">Resumo</CardTitle>
                </CardHeader>
                <CardContent>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                    {summary}
                </p>
                </CardContent>
            </Card>
            )}
            {isLoadingSummary && (
            <div className="flex items-center space-x-2">
                <div className="h-4 w-4 rounded-full bg-primary animate-pulse"></div>
                <p className="text-sm text-muted-foreground">Analisando a transcrição...</p>
            </div>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
