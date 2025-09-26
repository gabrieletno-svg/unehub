import Link from 'next/link';
import {
  Monitor,
  Clock,
  Server,
  Shield,
  TrendingUp,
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
    title: 'Website Monitoring',
    icon: Monitor,
    description:
      "Real-time tracking of your website's performance and availability.",
  },
  {
    title: 'Uptime Reports',
    icon: Clock,
    description:
      'Detailed uptime reports and analytics to ensure your site is always online.',
  },
  {
    title: 'Server Health',
    icon: Server,
    description:
      'Monitor server health and performance with detailed metrics and alerts.',
  },
  {
    title: 'Security Scans',
    icon: Shield,
    description:
      'Automated security scans to protect your site from threats and vulnerabilities.',
  },
  {
    title: 'Performance Analytics',
    icon: TrendingUp,
    description:
      "In-depth performance analytics to help you optimize your website's speed.",
  },
  {
    title: 'Team Collaboration',
    icon: Users,
    description:
      'Collaborate with your team members and manage project tasks effectively.',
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
              <Link href="#">View</Link>
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
