export type UserRole = 'manager' | 'employee';

export type Category = 'Trabalho' | 'Pessoal' | 'Ideias' | 'Urgente';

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

    
