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

export type Channel = {
  id: string;
  uid: string; // Kept for some legacy components, id is preferred
  type: 'channel' | 'dm';
  name: string;
  unreadCount?: { [key: string]: number }; // Maps userId to unread count
  online?: boolean;
  avatar?: string;
  members?: string[];
  lastMessage?: {
      text: string;
      timestamp: Timestamp;
  }
};

export type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  timestamp: Timestamp;
}
