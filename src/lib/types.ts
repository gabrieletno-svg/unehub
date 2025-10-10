import { Timestamp } from 'firebase/firestore';

export type UserRole = 'manager' | 'employee';

export type UserProfile = {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  organizationId?: string;
};


export type Category = 'Trabalho' | 'Pessoal' | 'Ideias' | 'Urgente' | 'Reunião';

export type Note = {
  id: string;
  uid: string;
  content: string;
  category: Category;
  createdAt: Timestamp;
};

export type Summary = {
  id: string;
  uid: string;
  roomName: string;
  summary: string;
  createdAt: Timestamp;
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

// --- Tipos para o Quadro de Tarefas (Kanban) ---

export type Task = {
  id: string;
  boardId: string;
  columnId: ColumnId;
  title: string;
  description?: string;
  order: number;
  assignee: string | null;
  status: 'todo' | 'in-progress' | 'done';
  tags?: string[];
  dueDate?: Timestamp;
  createdAt: Timestamp;
  lastModified?: Timestamp;
  uid: string; // ID do criador
};

export type ColumnId = 'todo' | 'in-progress' | 'done' | string; // Permite colunas customizadas

export type Column = {
  id: ColumnId;
  boardId: string;
  title: string;
  taskIds: string[]; // Apenas IDs para manter a ordem
  order: number;
};

export type Board = {
    id: string;
    title: string;
    creatorId: string;
    createdAt: Timestamp;
    columnOrder: ColumnId[];
}

// --- Tipos para o Chat com Firebase ---

// Representa uma única mensagem dentro de um canal de chat
export type ChatMessage = {
  id: string; // ID único da mensagem
  text: string;
  senderId: string;
  senderName: string; // Fallback name
  timestamp: number; // Server timestamp
};

// Representa um metadado de uma conversa no Firestore
export type Conversation = {
  channelId: string; // ID do canal (e.g., uid1_uid2 ou um ID de grupo único)
  lastMessage?: string;
  lastMessageTimestamp?: number; // Milliseconds
  photoURL?: string; 
  displayName: string; 
  unreadCount: number;
};
