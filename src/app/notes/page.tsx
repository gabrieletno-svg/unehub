
'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Mic, BrainCircuit, FilePlus, Trash2, MicOff, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { transcribeAndOrganizeNote } from '@/ai/flows/transcribe-and-organize-note-flow';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

type Category = 'Trabalho' | 'Pessoal' | 'Ideias' | 'Urgente';

type Note = {
  id: string;
  content: string;
  category: Category;
  timestamp: string;
};

const categoryStyles: Record<Category, string> = {
  Trabalho: 'border-transparent bg-blue-500/20 text-blue-500 hover:bg-blue-500/30',
  Pessoal: 'border-transparent bg-green-500/20 text-green-500 hover:bg-green-500/30',
  Ideias: 'border-transparent bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30',
  Urgente: 'border-transparent bg-red-500/20 text-red-500 hover:bg-red-500/30',
};

export default function NotesPage() {
  const { toast } = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [currentNote, setCurrentNote] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category>('Trabalho');

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleSaveNote = () => {
    if (currentNote.trim() === '') {
      toast({
        variant: 'destructive',
        title: 'Nota Vazia',
        description: 'Não é possível salvar uma nota vazia.',
      });
      return;
    }

    const newNote: Note = {
      id: `note-${Date.now()}`,
      content: currentNote,
      category: selectedCategory,
      timestamp: new Date().toLocaleString('pt-BR'),
    };

    setNotes(prev => [newNote, ...prev]);
    setCurrentNote('');
    toast({
      title: 'Nota Salva!',
      description: `Sua nota foi salva na categoria "${selectedCategory}".`,
    });
  };

  const handleDeleteNote = (id: string) => {
    setNotes(prev => prev.filter(note => note.id !== id));
    toast({
      title: 'Nota Excluída',
    });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setIsRecording(true);
      audioChunksRef.current = [];
      mediaRecorderRef.current = new MediaRecorder(stream);

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        setIsProcessing(true);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = reader.result as string;
          try {
            const result = await transcribeAndOrganizeNote({ audioDataUri: base64Audio });
            setCurrentNote(prev => prev + (prev ? '\n\n' : '') + result.organizedNote);
            toast({
              title: 'Áudio Processado!',
              description: 'Sua nota foi transcrita e organizada pela IA.',
            });
          } catch (error) {
            console.error('Error processing audio:', error);
            toast({
              variant: 'destructive',
              title: 'Erro de Processamento',
              description: 'Não foi possível processar o áudio com a IA.',
            });
          } finally {
            setIsProcessing(false);
          }
        };
      };

      mediaRecorderRef.current.start();
      toast({
        title: 'Gravação Iniciada',
        description: 'Fale agora para gravar sua nota.',
      });
    } catch (error) {
      console.error('Error accessing microphone:', error);
      toast({
        variant: 'destructive',
        title: 'Acesso ao Microfone Negado',
        description: 'Por favor, permita o acesso ao microfone para usar esta função.',
      });
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      // Get the tracks from the stream and stop them to turn off the mic indicator
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      toast({
        title: 'Gravação Parada',
        description: 'Processando seu áudio com IA...',
      });
    }
  };

  return (
    <div className="flex flex-col h-screen bg-background text-foreground">
      <header className="flex items-center justify-between p-4 px-6 border-b">
        <div className="flex items-center gap-3">
          <FilePlus className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-xl font-bold">Bloco de Notas com IA</h1>
            <p className="text-sm text-muted-foreground">Capture, organize e transcreva suas ideias</p>
          </div>
        </div>
        <Link href="/">
          <Button variant="outline">Voltar para o Início</Button>
        </Link>
      </header>
      
      <main className="flex-1 grid md:grid-cols-3 gap-6 p-6 overflow-hidden">
        {/* Input Section */}
        <div className="md:col-span-1 flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Nova Nota</CardTitle>
              <CardDescription>Escreva ou grave uma nota. A IA pode transcrever e organizar para você.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Textarea
                placeholder="Comece a digitar sua nota aqui..."
                value={currentNote}
                onChange={(e) => setCurrentNote(e.target.value)}
                rows={10}
                className="bg-input border-border"
              />
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Categoria:</span>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(categoryStyles) as Category[]).map(cat => (
                    <Badge
                      key={cat}
                      variant={selectedCategory === cat ? 'default' : 'secondary'}
                      onClick={() => setSelectedCategory(cat)}
                      className={cn(
                        'cursor-pointer',
                        selectedCategory === cat ? categoryStyles[cat] + ' hover:bg-opacity-80' : 'bg-accent text-muted-foreground'
                      )}
                    >
                      {cat}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSaveNote} className="flex-1">
                  <FilePlus className="mr-2" /> Salvar Nota
                </Button>
                {isRecording ? (
                  <Button onClick={stopRecording} variant="destructive" className="flex-1" disabled={isProcessing}>
                    {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MicOff className="mr-2" />}
                    {isProcessing ? 'Processando...' : 'Parar'}
                  </Button>
                ) : (
                  <Button onClick={startRecording} variant="outline" className="flex-1">
                    <Mic className="mr-2" /> Gravar
                  </Button>
                )}
              </div>
              {isProcessing && (
                <Alert>
                  <BrainCircuit className="h-4 w-4" />
                  <AlertTitle>IA trabalhando!</AlertTitle>
                  <AlertDescription>
                    Aguarde enquanto transcrevemos e organizamos sua nota.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Notes List Section */}
        <div className="md:col-span-2 flex flex-col">
          <h2 className="text-xl font-semibold mb-4 px-1">Notas Salvas</h2>
          <div className="flex-1 overflow-y-auto pr-2 -mr-2 space-y-4">
            {notes.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground rounded-lg border-2 border-dashed bg-card/50 p-8">
                <FilePlus className="h-12 w-12 mb-4" />
                <h3 className="text-lg font-semibold">Nenhuma nota ainda</h3>
                <p className="text-sm">Suas notas salvas aparecerão aqui.</p>
              </div>
            ) : (
              notes.map(note => (
                <Card key={note.id} className="bg-card/80">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <Badge className={cn('font-semibold', categoryStyles[note.category])}>{note.category}</Badge>
                    <Button variant="ghost" size="icon" className="w-8 h-8 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteNote(note.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm text-card-foreground/90">{note.content}</p>
                    <p className="text-xs text-muted-foreground mt-4">{note.timestamp}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
