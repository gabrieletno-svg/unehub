import Link from 'next/link';
import {
  FileText,
  Clock,
  Mic,
  Lightbulb,
  Target,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';

type CardData = {
  title: string;
  icon: LucideIcon;
  description: string;
};

const cardData: CardData[] = [
  {
    title: 'Resumos de Reuniões (IA)',
    icon: FileText,
    description:
      'Gere resumos e pontos de ação automaticamente a partir de transcrições de reuniões.',
  },
  {
    title: 'Reuniões Rápidas',
    icon: Clock,
    description:
      'Inicie uma reunião focada de 5 minutos com captura automática de notas.',
  },
  {
    title: 'Notas por Voz',
    icon: Mic,
    description:
      'Transcreva notas de voz para texto e organize-as por tópicos para fácil referência.',
  },
  {
    title: 'Brainstorm Colaborativo',
    icon: Lightbulb,
    description:
      'Colabore em tempo real com sua equipe, compartilhando ideias e documentos.',
  },
  {
    title: 'Prioridades Diárias (IA)',
    icon: Target,
    description:
      'Receba sugestões das 3 principais prioridades do dia, geradas a partir de suas notas e calendário.',
  },
  {
    title: 'Comunidades e Networking',
    icon: Users,
    description:
      'Crie comunidades, conecte-se com colegas e gerencie projetos em equipe.',
  },
];

export function DashboardCards() {
  return (
    <div className="p-4 md:p-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {cardData.map((card) => (
        <Card key={card.title} className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-3 text-base font-semibold">
              <card.icon className="h-6 w-6 text-primary" />
              {card.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-grow">
            <p className="text-muted-foreground text-sm">{card.description}</p>
          </CardContent>
          <CardFooter>
            <Button variant="outline" className="w-full" asChild>
              <Link href="#">Acessar</Link>
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
