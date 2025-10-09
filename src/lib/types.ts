import { Timestamp } from 'firebase/firestore';

export type UserRole = 'manager' | 'employee';

export type UserProfile = {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  searchName?: string;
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

// --- Tipos para o Chat com Firebase RTDB ---

// Representa uma única mensagem dentro de um canal de chat
export type ChatMessage = {
  id: string; // ID único da mensagem
  text: string;
  senderId: string;
  senderName: string;
  timestamp: number;
};

// Representa um canal de chat, que pode ser um chat individual ou um grupo
export type Conversation = {
  channelId: string; // ID do canal (e.g., uid1_uid2 ou um ID de grupo único)
  isGroup: boolean;
  groupName?: string; // Apenas se for um grupo
  lastMessage?: string;
  lastMessageTimestamp?: number;
  members: Record<string, UserProfile>; // Dicionário de membros (uid: UserProfile)
  photoURL?: string; // URL da foto (para grupos) ou do outro utilizador (em chat individual)
  displayName: string; // Nome a ser exibido na lista (nome do grupo ou do outro utilizador)
};
