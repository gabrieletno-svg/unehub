'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  BrainCircuit,
  Calendar,
  CheckCircle,
  Folder,
  Home as HomeIcon,
  LineChart,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Users,
  Video,
} from 'lucide-react';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { Textarea } from '@/components/ui/textarea';
import Image from 'next/image';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import Link from 'next/link';
import { Separator } from '@/components/ui/separator';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { summarizeTranscript } from '@/ai/flows/summarize-transcript-flow';

const agendaItems = [
  {
    time: '09:00',
    title: 'Reunião de Planejamento',
    category: 'Reunião',
  },
  {
    time: '11:30',
    title: 'Revisão de Projeto',
    category: 'Revisão',
  },
  {
    time: '14:00',
    title: 'Brainstorming IA',
    category: 'Criativo',
  },
  {
    time: '16:00',
    title: 'Check-in da Equipe',
    category: 'Reunião',
  },
];

const priorities = [
  'Finalizar o relatório de vendas do Q2',
  'Preparar a apresentação para a reunião de stakeholders',
  'Revisar o design do novo dashboard',
];

const recentProjects = [
  {
    name: 'Dashboard de Vendas',
    lastUpdated: '2 horas atrás',
  },
  {
    name: 'App Mobile OneHub',
    lastUpdated: '5 horas atrás',
  },
  {
    name: 'Website Institucional',
    lastUpdated: '1 dia atrás',
  },
];

const NavLink = ({
  href,
  icon,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) => (
  <Link
    href={href}
    className="flex items-center gap-3 rounded-md px-3 py-2 text-muted-foreground transition-all hover:bg-accent hover:text-accent-foreground"
  >
    {icon}
    {children}
  </Link>
);

export default function Home() {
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
    <div className="bg-background text-foreground min-h-screen">
      <header className="flex justify-between items-center p-4 border-b border-border">
        <div className="flex items-center gap-4">
          <svg
            width="40"
            height="40"
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop
                  offset="0%"
                  style={{ stopColor: '#41ae71', stopOpacity: 1 }}
                />
                <stop
                  offset="100%"
                  style={{ stopColor: '#044422', stopOpacity: 1 }}
                />
              </linearGradient>
            </defs>
            <rect width="100" height="100" rx="20" fill="url(#grad1)" />
            <text
              x="50%"
              y="50%"
              dominantBaseline="central"
              textAnchor="middle"
              fontSize="40"
              fontWeight="bold"
              fill="white"
            >
              OH
            </text>
          </svg>
          <nav className="hidden md:flex items-center gap-4 text-sm font-medium">
            <Link
              href="#"
              className="text-foreground transition-colors hover:text-foreground/80"
            >
              Início
            </Link>
            <Link
              href="#"
              className="text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Projetos
            </Link>
            <Link
              href="#"
              className="text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Tarefas
            </Link>
            <Link
              href="#"
              className="text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Equipe
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu className="h-6 w-6" />
                <span className="sr-only">Abrir menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader className="mb-4">
                <SheetTitle>OneHub</SheetTitle>
              </SheetHeader>
              <nav className="grid gap-2 text-lg font-medium">
                <NavLink href="#" icon={<HomeIcon className="h-5 w-5" />}>
                  Início
                </NavLink>
                <NavLink href="#" icon={<Folder className="h-5 w-5" />}>
                  Projetos
                </NavLink>
                <NavLink href="#" icon={<CheckCircle className="h-5 w-5" />}>
                  Tarefas
                </NavLink>
                <NavLink href="#" icon={<Users className="h-5 w-5" />}>
                  Equipe
                </NavLink>
                <Separator className="my-2" />
                <NavLink href="#" icon={<LineChart className="h-5 w-5" />}>
                  Análises
                </NavLink>
                <NavLink href="#" icon={<MessageSquare className="h-5 w-5" />}>
                  Comunidades
                </NavLink>
                <NavLink href="#" icon={<Settings className="h-5 w-5" />}>
                  Configurações
                </NavLink>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <main className="p-4 md:p-6 lg:p-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Agenda de Hoje</CardTitle>
                <CardDescription>Seus compromissos para hoje.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {agendaItems.map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center space-x-4 p-2 rounded-md hover:bg-accent"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-1 h-8 bg-primary rounded-full"></div>
                      <span className="text-sm font-medium text-muted-foreground w-12 text-center">
                        {item.time}
                      </span>
                    </div>
                    <div className="flex-grow">
                      <p className="font-semibold">{item.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {item.category}
                      </p>
                    </div>
                    <Button variant="link" className="text-muted-foreground">
                      Detalhes
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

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
                      placeholder="Cole a transcrição aqui ou grave o áudio..."
                      className="min-h-[150px] md:min-h-[225px]"
                      value={transcript}
                      onChange={(e) => setTranscript(e.target.value)}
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
                  <Button onClick={handleGenerateSummary} disabled={isLoadingSummary}>
                    {isLoadingSummary ? 'Gerando...' : 'Gerar Resumo'}
                  </Button>
                  <Button variant="outline">Gravar Áudio</Button>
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

            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Projetos Recentes</CardTitle>
                <CardDescription>
                  Acesse seus projetos mais recentes.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {recentProjects.map((project) => (
                  <div
                    key={project.name}
                    className="flex items-center space-x-4 p-2 rounded-md hover:bg-accent"
                  >
                    <Folder className="w-6 h-6 text-primary" />
                    <div className="flex-grow">
                      <p className="font-semibold">{project.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {project.lastUpdated}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm">
                      Abrir
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Ações Rápidas</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <Button
                  variant="outline"
                  className="flex-col h-24 w-full bg-card border-primary/20 hover:bg-primary/10 hover:border-primary/50"
                >
                  <Calendar className="h-6 w-6 text-primary mb-2" />
                  <span>Agendar</span>
                </Button>
                <Button
                  variant="outline"
                  className="flex-col h-24 w-full bg-card border-primary/20 hover:bg-primary/10 hover:border-primary/50"
                >
                  <BrainCircuit className="h-6 w-6 text-primary mb-2" />
                  <span>IA Hub</span>
                </Button>
                <Button
                  variant="outline"
                  className="flex-col h-24 w-full bg-card border-primary/20 hover:bg-primary/10 hover:border-primary/50"
                >
                  <Plus className="h-6 w-6 text-primary mb-2" />
                  <span>Nova Tarefa</span>
                </Button>
                <Button
                  variant="outline"
                  className="flex-col h-24 w-full bg-card border-primary/20 hover:bg-primary/10 hover:border-primary/50"
                >
                  <Folder className="h-6 w-6 text-primary mb-2" />
                  <span>Novo Projeto</span>
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Prioridades do Dia (IA)</CardTitle>
                <CardDescription>
                  Sugestões da IA para focar no que importa.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {priorities.map((priority, index) => (
                  <div
                    key={index}
                    className="flex items-start space-x-3 p-2 rounded-md hover:bg-accent"
                  >
                    <CheckCircle className="w-5 h-5 text-green-500 mt-1 flex-shrink-0" />
                    <p className="font-medium text-sm">{priority}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

    