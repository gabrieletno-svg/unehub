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
  Menu,
  Plus,
} from 'lucide-react';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { Textarea } from '@/components/ui/textarea';
import Image from 'next/image';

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

export default function Home() {
  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="flex justify-between items-center p-4 border-b border-border">
        <Image src="/logo.svg" alt="OneHub Logo" width={40} height={40} />
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="h-6 w-6" />
          </Button>
        </div>
      </header>

      <main className="p-4 md:p-6 lg:p-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Agenda de Hoje</CardTitle>
                <CardDescription>
                  Seus compromissos para hoje.
                </CardDescription>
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
                <CardDescription>Cole a transcrição da sua reunião abaixo para obter um resumo.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea placeholder="Cole a transcrição aqui..." className="min-h-[150px]" />
                <Button>Gerar Resumo</Button>
                <Card className="bg-accent/50 border-border">
                  <CardHeader>
                    <CardTitle className="text-lg">Resumo</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">— O resumo da reunião aparecerá aqui. —</p>
                  </CardContent>
                </Card>
              </CardContent>
            </Card>

            <Card className="bg-card border-card">
              <CardHeader>
                <CardTitle>Projetos Recentes</CardTitle>
                <CardDescription>Acesse seus projetos mais recentes.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
              {recentProjects.map((project) => (
                  <div key={project.name} className="flex items-center space-x-4 p-2 rounded-md hover:bg-accent">
                    <Folder className="w-6 h-6 text-primary" />
                    <div className="flex-grow">
                      <p className="font-semibold">{project.name}</p>
                      <p className="text-sm text-muted-foreground">{project.lastUpdated}</p>
                    </div>
                    <Button variant="ghost" size="sm">Abrir</Button>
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
                    <CardDescription>Sugestões da IA para focar no que importa.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    {priorities.map((priority, index) => (
                        <div key={index} className="flex items-start space-x-3 p-2 rounded-md hover:bg-accent">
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
