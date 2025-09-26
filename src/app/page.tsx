import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, BrainCircuit, Menu } from 'lucide-react';
import { Logo } from '@/components/logo';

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

export default function Home() {
  return (
    <div className="bg-black text-white min-h-screen font-sans">
      <header className="flex justify-between items-center p-4">
        <Logo />
        <Button variant="ghost" size="icon">
          <Menu className="h-6 w-6" />
        </Button>
      </header>
      <main className="p-4 space-y-6">
        <Card className="bg-card border-card">
          <CardHeader>
            <CardTitle className="text-white text-xl">Agenda de Hoje</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {agendaItems.map((item) => (
              <div key={item.title} className="flex items-center space-x-4">
                <div className="flex items-center space-x-3">
                  <div className="w-1 h-8 bg-primary rounded-full"></div>
                  <span className="text-sm text-muted-foreground">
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
            <CardTitle className="text-white text-xl">Ações Rápidas</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center space-x-4">
            <Button
              variant="outline"
              className="flex-col h-20 w-20 bg-card border-primary/50 hover:bg-primary/10"
            >
              <Calendar className="h-6 w-6 text-primary" />
            </Button>
            <Button
              variant="outline"
              className="flex-col h-20 w-20 bg-card border-primary/50 hover:bg-primary/10"
            >
              <BrainCircuit className="h-6 w-6 text-primary" />
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
