'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Mic, FilePlus, Trash2, MicOff, Loader2, UserX } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { transcribeAndOrganizeNote } from '@/ai/flows/transcribe-and-organize-note-flow';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import { useFirebase } from '@/firebase';
import { collection, addDoc, query, where, onSnapshot, deleteDoc, doc, Timestamp, orderBy } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import { Note, Category } from '@/lib/types';


const categoryStyles: Record<Category, string> = {
  Trabalho: 'border-blue-500/80',
  Pessoal: 'border-green-500/80',
  Ideias: 'border-yellow-500/80',
  Urgente: 'border-red-500/80',
  Reunião: 'border-indigo-500/80',
};

const categoryBadgeStyles: Record<Category, string> = {
  Trabalho: 'border-transparent bg-blue-500/20 text-blue-500 hover:bg-blue-500/30',
  Pessoal: 'border-transparent bg-green-500/20 text-green-500 hover:bg-green-500/30',
  Ideias: 'border-transparent bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30',
  Urgente: 'border-transparent bg-red-500/20 text-red-500 hover:bg-red-500/30',
  Reunião: 'border-transparent bg-indigo-500/20 text-indigo-500 hover:bg-indigo-500/30',
};

const supportedMimeTypes = [
    'audio/webm;codecs=opus',
    'audio/mp4',
    'audio/webm',
    'audio/ogg',
    'audio/wav',
];


export default function NotesPage() {
  const { toast } = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [currentNote, setCurrentNote] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category>('Trabalho');
  const [isSaving, setIsSaving] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoadingNotes, setIsLoadingNotes] = useState(true);
  const [isRecordingSupported, setIsRecordingSupported] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const { user: currentUser, firestore: db, isAuthReady } = useFirebase();
  
  useEffect(() => {
    if (typeof window !== 'undefined' && window.MediaRecorder) {
        setIsRecordingSupported(true);
    }
  }, []);

  useEffect(() => {
    if (!isAuthReady) {
        setIsLoadingNotes(true);
        return;
    };
    
    if (!currentUser || !db) {
        setIsLoadingNotes(false);
        setNotes([]);
        return;
    }
    
    const q = query(
        collection(db, 'notes'), 
        where('uid', '==', currentUser.uid),
        orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const userNotes = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Note));
        setNotes(userNotes);
        setIsLoadingNotes(false);
    }, (error) => {
        console.error("Error fetching real-time notes: ", error);
        toast({
            variant: "destructive",
            title: "Erro ao buscar notas",
            description: "Não foi possível carregar suas notas.",
        });
        setIsLoadingNotes(false);
    });

    return () => unsubscribe();
  }, [isAuthReady, currentUser, db, toast]);

  const handleSaveNote = useCallback(async () => {
    if (!currentUser || !db) {
      toast({
        variant: 'destructive',
        title: 'Ação Bloqueada',
        description: 'Você precisa estar logado para salvar uma nota.',
      });
      return;
    }
    if (currentNote.trim() === '') {
      toast({
        variant: 'destructive',
        title: 'Nota Vazia',
        description: 'Não é possível salvar uma nota vazia.',
      });
      return;
    }
    
    setIsSaving(true);
    try {
      await addDoc(collection(db, "notes"), {
        uid: currentUser.uid,
        content: currentNote,
        category: selectedCategory,
        createdAt: Timestamp.now(),
      });

      setCurrentNote('');
      toast({
        title: 'Nota Salva!',
        description: `Sua nota foi salva na categoria "${selectedCategory}".`,
      });
    } catch (error) {
       console.error("Error saving note: ", error);
      toast({
        variant: "destructive",
        title: "Erro ao Salvar",
        description: "Não foi possível salvar sua nota.",
      });
    } finally {
        setIsSaving(false);
    }
  }, [currentUser, db, currentNote, selectedCategory, toast]);

  const handleDeleteNote = useCallback(async (id: string) => {
    if (!currentUser || !db) {
       toast({ variant: 'destructive', title: 'Ação Bloqueada' });
       return;
    }
    try {
        await deleteDoc(doc(db, "notes", id));
        toast({
            title: 'Nota Excluída',
        });
    } catch (error) {
        console.error("Error deleting note: ", error);
        toast({
            variant: "destructive",
            title: "Erro ao Excluir",
            description: "Não foi possível excluir a nota.",
        });
    }
  }, [currentUser, db, toast]);

  const startRecording = useCallback(async () => {
    if (!currentUser) {
       toast({ variant: 'destructive', title: 'Ação Bloqueada', description: 'Você precisa estar logado para gravar.' });
       return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setIsRecording(true);
      audioChunksRef.current = [];

      const supportedType = supportedMimeTypes.find(type => MediaRecorder.isTypeSupported(type));
      
      if (!supportedType) {
        throw new Error("Nenhum formato de áudio suportado encontrado.");
      }
      
      const options = { mimeType: supportedType };
      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        setIsProcessing(true);
        const audioBlob = new Blob(audioChunksRef.current, { type: supportedType });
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

      recorder.start();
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
  }, [currentUser, toast]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      // Parar as tracks do microfone para o indicador do navegador desaparecer
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      toast({
        title: 'Gravação Parada',
        description: 'Processando seu áudio com IA...',
      });
    }
  }, [isRecording, toast]);

  if (!isAuthReady) {
     return (
        <div className="flex flex-1 flex-col p-4 md:p-6 lg:p-8 space-y-8 h-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      );
  }

  if (!currentUser && isAuthReady) {
      return (
        <div className="flex flex-1 flex-col p-4 md:p-6 lg:p-8 space-y-8 h-full items-center justify-center">
            <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground rounded-lg border-2 border-dashed bg-card/50 p-8">
                <UserX className="h-12 w-12 mb-4" />
                <h3 className="text-lg font-semibold">Login Necessário</h3>
                <p className="text-sm">Faça login para ver e criar suas notas.</p>
            </div>
        </div>
      );
  }

  const isUiDisabled = isProcessing || isSaving || !currentUser;

  return (
    <div className="flex flex-1 flex-col p-4 md:p-6 lg:p-8 space-y-8">
        <div className="grid md:grid-cols-3 gap-6 h-full">
            {/* Notes List Section */}
            <div className="md:col-span-2 flex flex-col">
                <h2 className="text-xl font-semibold mb-4 px-1">Notas Salvas</h2>
                <div className="flex-1 overflow-y-auto pr-2 -mr-2 space-y-4">
                    {isLoadingNotes ? (
                    <div className="space-y-4">
                        <Skeleton className="h-32 w-full" />
                        <Skeleton className="h-32 w-full" />
                        <Skeleton className="h-32 w-full" />
                    </div>
                    ) : notes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground rounded-lg border-2 border-dashed bg-card/50 p-8">
                        <FilePlus className="h-12 w-12 mb-4" />
                        <h3 className="text-lg font-semibold">Nenhuma nota ainda</h3>
                        <p className="text-sm">As suas notas salvas aparecerão aqui.</p>
                    </div>
                    ) : (
                    notes.map(note => (
                        <Card key={note.id} className={cn("bg-card/80 border-l-4", categoryStyles[note.category])}>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                             <Badge className={cn('font-semibold', categoryBadgeStyles[note.category])}>{note.category}</Badge>
                            <Button variant="ghost" size="icon" className="w-8 h-8 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteNote(note.id)}>
                            <Trash2 className="w-4 h-4" />
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <p className="whitespace-pre-wrap text-sm text-card-foreground/90">{note.content}</p>
                            <p className="text-xs text-muted-foreground mt-4">{note.createdAt.toDate().toLocaleString('pt-BR')}</p>
                        </CardContent>
                        </Card>
                    ))
                    )}
                </div>
            </div>

            {/* Input Section */}
            <div className="md:col-span-1 flex flex-col gap-6">
            <Card className="shadow-md">
                <CardHeader>
                <CardTitle>Nova Nota</CardTitle>
                <CardDescription>Escreva ou grave uma nota. A IA pode transcrever e organizar para você.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                <Textarea
                    placeholder={"Comece a digitar sua nota aqui..."}
                    value={currentNote}
                    onChange={(e) => setCurrentNote(e.target.value)}
                    rows={10}
                    className="bg-input border-border"
                    disabled={isUiDisabled}
                />
                <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Categoria:</span>
                    <div className="flex flex-wrap gap-2">
                    {(Object.keys(categoryBadgeStyles) as Category[]).map(cat => (
                        <Badge
                        key={cat}
                        onClick={() => !isUiDisabled && setSelectedCategory(cat)}
                        className={cn(
                            'cursor-pointer',
                            isUiDisabled ? 'cursor-not-allowed opacity-50' : '',
                            selectedCategory === cat ? categoryBadgeStyles[cat] : 'bg-accent text-muted-foreground hover:bg-accent/80'
                        )}
                        >
                        {cat}
                        </Badge>
                    ))}
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button onClick={handleSaveNote} className="flex-1" disabled={isUiDisabled || !currentNote.trim()}>
                      {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FilePlus className="mr-2 h-4 w-4" />}
                      {isSaving ? 'A Salvar...' : 'Salvar Nota'}
                    </Button>
                    {isRecordingSupported && (
                        isRecording ? (
                        <Button onClick={stopRecording} variant="destructive" className="flex-1" disabled={isProcessing}>
                            {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MicOff className="mr-2 h-4 w-4" />}
                            {isProcessing ? 'A Processar...' : 'Parar'}
                        </Button>
                        ) : (
                        <Button onClick={startRecording} variant="outline" className="flex-1" disabled={isUiDisabled}>
                            <Mic className="mr-2 h-4 w-4" /> Gravar
                        </Button>
                        )
                    )}
                </div>
                {isProcessing && (
                    <Alert>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <AlertTitle>IA a trabalhar!</AlertTitle>
                    <AlertDescription>
                        Aguarde enquanto transcrevemos e organizamos a sua nota.
                    </AlertDescription>
                    </Alert>
                )}
                </CardContent>
            </Card>
            </div>

        </div>
    </div>
  );
}
