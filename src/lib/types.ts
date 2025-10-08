
import { Timestamp } from 'firebase/firestore';

export type UserRole = 'manager' | 'employee';

export type UserProfile = {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
};


export type Category = 'Trabalho' | 'Pessoal' | 'Ideias' | 'Urgente' | 'Reunião';

export type Note = {
  id: string;
  uid: string;
  content: string;
  category: Category;
  createdAt: {
    toDate: () => Date;
  };
};

export type Summary = {
  id: string;
  uid: string;
  roomName: string;
  summary: string;
  createdAt: {
    toDate: () => Date;
  };
};

export type AgendaItem = {
    id: string;
    uid: string;
    title: string;
    category: string;
    time: string;
    date: Timestamp;
    createdAt: Timestamp;
};

export type Notification = {
    id: string;
    uid: string;
    message: string;
    href: string;
    read: boolean;
    createdAt: Timestamp;
};

export type ChecklistItem = {
  text: string;
  completed: boolean;
};

export type ActivityLog = {
  text: string;
  timestamp: Timestamp;
};

export type Task = {
  id: string;
  title: string;
  description: string;
  tag: string;
  dueDate: Timestamp | null;
  assignee: string;
  column: ColumnId;
  uid: string;
  order: number;
  createdAt: Timestamp;
  checklist?: ChecklistItem[];
  activity?: ActivityLog[];
};

export type ColumnId = 'todo' | 'in-progress' | 'done';

export type Column = {
  id: ColumnId;
  title: string;
  tasks: Task[];
};

// Tipos para o chat com PubNub
export type Channel = {
  id: string; // O ID do canal na PubNub (ex: 'channel.marketing' ou 'dm.user1_user2')
  uid?: string; // Mantido para compatibilidade
  name: string; // Nome de exibição (ex: 'marketing' ou 'João Silva')
  type: 'channel' | 'dm';
  avatar?: string; // Para DMs
  online?: boolean; // Status de presença
  members?: string[]; // UIDs dos membros
  unreadCount?: number; // Contagem de não lidas para o utilizador atual
};

export type ChatMessage = {
  id: string; // timetoken ou uuid da mensagem
  timetoken: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
};
