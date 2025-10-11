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

// --- KANBAN BOARD TYPES (New Structure) ---

export type Mural = {
  id: string;
  name: string;
  ownerId: string;
  createdAt: Timestamp;
};

export type Quadro = {
  id: string;
  muralId: string;
  name: string;
  orderIndex: number;
};

export type Tarefa = {
  id: string;
  muralId: string;
  boardId: string; // This is the ID of the Quadro (column)
  title: string;
  description?: string;
  orderIndex: number;
  assignedTo?: string | null; // User UID
  status: 'todo' | 'in-progress' | 'done';
  dueDate?: Timestamp | null;
  createdAt: Timestamp;
  checklist?: { id: string; text: string; completed: boolean }[];
};


// --- Tipos para o Chat com Firebase ---

// Representa uma única mensagem dentro de um canal de chat
export type ChatMessage = {
  id: string; // ID único da mensagem
  text: string;
  senderId: string;
  senderName:string; // Fallback name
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
