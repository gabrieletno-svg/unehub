
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Search, Plus, Calendar, User, MoreHorizontal, ArrowRight } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import Link from 'next/link';

type Task = {
  id: string;
  title: string;
  description: string;
  tag: string;
  dueDate: string | null;
  assignee: string;
};

type ColumnId = 'todo' | 'in-progress' | 'done';

type Column = {
  id: ColumnId;
  title: string;
  tasks: Task[];
};

const initialColumns: Column[] = [
  {
    id: 'todo',
    title: 'A Fazer',
    tasks: [
      {
        id: 'task-1',
        title: 'Escrever copy para anúncios',
        description: 'Criar textos persuasivos para anúncios do Facebook e Google',
        tag: 'Marketing',
        dueDate: null,
        assignee: 'marketing',
      },
      {
        id: 'task-2',
        title: 'Definir personas da campanha',
        description: 'Pesquisar e definir o público-alvo para os anúncios',
        tag: 'Marketing',
        dueDate: null,
        assignee: 'marketing',
      },
    ],
  },
  {
    id: 'in-progress',
    title: 'Em Progresso',
    tasks: [
      {
        id: 'task-3',
        title: 'Configurar a base de dados',
        description: 'Preparar esquemas e tabelas para o projeto',
        tag: 'Desenvolvimento',
        dueDate: null,
        assignee: 'desenvolvedor',
      },
      {
        id: 'task-4',
        title: 'Desenvolver API de autenticação',
        description: 'Implementar o endpoint de login e registro de usuários',
        tag: 'Desenvolvimento',
        dueDate: null,
        assignee: 'desenvolvedor',
      },
    ],
  },
  {
    id: 'done',
    title: 'Concluído',
    tasks: [
      {
        id: 'task-5',
        title: 'Criar wireframes da homepage',
        description: 'Definir a estrutura e layout da nova homepage',
        tag: 'Design',
        dueDate: null,
        assignee: 'designer',
      },
    ],
  },
];

const tagColors: {[key: string]: string} = {
    'Marketing': 'bg-orange-400/20 text-orange-500 border-orange-400/30',
    'Desenvolvimento': 'bg-blue-400/20 text-blue-500 border-blue-400/30',
    'Design': 'bg-purple-400/20 text-purple-500 border-purple-400/30',
}


const TaskCard = ({ task, onMoveTask }: { task: Task, onMoveTask: (taskId: string, targetColumn: ColumnId) => void }) => {
  return (
    <Card className="mb-4 bg-card-foreground/5 p-4 rounded-lg border-border/60 hover:shadow-lg transition-shadow">
      <CardContent className="p-0">
        <div className="flex justify-between items-start">
          <h3 className="font-semibold text-card-foreground">{task.title}</h3>
           <DropdownMenu>
            <DropdownMenuTrigger asChild>
               <Button variant="ghost" size="icon" className="w-6 h-6">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onMoveTask(task.id, 'todo')}>
                Mover para A Fazer
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMoveTask(task.id, 'in-progress')}>
                Mover para Em Progresso
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onMoveTask(task.id, 'done')}>
                Mover para Concluído
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
         <Badge variant="secondary" className={tagColors[task.tag] || 'bg-gray-400/20 text-gray-500 border-gray-400/30'}>{task.tag}</Badge>
        <p className="text-sm text-muted-foreground mt-2 mb-4">{task.description}</p>
        <div className="flex justify-between items-center text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5" />
            <span>{task.dueDate || 'Sem prazo'}</span>
          </div>
          <div className="flex items-center gap-2">
            <User className="w-3.5 h-3.5" />
            <span>{task.assignee}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};


export default function TasksPage() {
  const [columns, setColumns] = useState<Column[]>(initialColumns);

  const handleMoveTask = (taskId: string, targetColumnId: ColumnId) => {
    let taskToMove: Task | undefined;
    let sourceColumnId: ColumnId | undefined;

    // Find the task and its source column
    for (const column of columns) {
        const taskIndex = column.tasks.findIndex(t => t.id === taskId);
        if (taskIndex > -1) {
            taskToMove = column.tasks[taskIndex];
            sourceColumnId = column.id;
            break;
        }
    }

    if (!taskToMove || !sourceColumnId || sourceColumnId === targetColumnId) {
        return;
    }

    setColumns(prevColumns => {
        const newColumns = prevColumns.map(col => ({
            ...col,
            tasks: [...col.tasks]
        }));

        // Remove task from source column
        const sourceCol = newColumns.find(c => c.id === sourceColumnId);
        if (sourceCol) {
            sourceCol.tasks = sourceCol.tasks.filter(t => t.id !== taskId);
        }

        // Add task to target column
        const targetCol = newColumns.find(c => c.id === targetColumnId);
        if (targetCol && taskToMove) {
            targetCol.tasks.push(taskToMove);
        }
        
        return newColumns;
    });
  };

  return (
    <div className="flex flex-col h-screen bg-background text-foreground">
        <header className="flex items-center justify-between p-4 px-6 border-b">
            <div className="flex items-center gap-4">
                <Link href="/" className="flex items-center gap-3">
                    <CheckCircle className="h-7 w-7 text-primary" />
                    <div>
                        <h1 className="text-xl font-bold">Painel de Tarefas</h1>
                        <p className="text-sm text-muted-foreground">Organize seu fluxo de trabalho com gestão visual</p>
                    </div>
                </Link>
            </div>
            <div className="flex items-center gap-2">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input placeholder="Buscar tarefas..." className="pl-10 w-64 bg-input" />
                </div>
                <Button className="bg-green-600 hover:bg-green-700 text-white">
                    <Plus className="mr-2 h-5 w-5" />
                    Nova Tarefa
                </Button>
            </div>
        </header>
        <main className="flex-1 p-6 grid grid-cols-1 md:grid-cols-3 gap-6 overflow-auto">
            {columns.map((col) => (
            <div key={col.id} className="bg-card rounded-xl flex flex-col p-1">
                <div className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-2">
                        <div className={`w-2.5 h-2.5 rounded-full ${
                            col.id === 'todo' ? 'bg-gray-400' : 
                            col.id === 'in-progress' ? 'bg-blue-500' : 'bg-green-500'
                        }`}></div>
                        <h2 className="font-semibold">{col.title}</h2>
                    </div>
                    <Badge variant="secondary" className="text-muted-foreground">{col.tasks.length}</Badge>
                </div>
                <div className="flex-1 px-4 pb-4 overflow-y-auto">
                    {col.tasks.map((task) => (
                        <TaskCard key={task.id} task={task} onMoveTask={handleMoveTask} />
                    ))}
                </div>
            </div>
            ))}
      </main>
    </div>
  );
}
