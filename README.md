# Une Hub - Plataforma de Produtividade

Une Hub é uma plataforma completa de produtividade que integra videoconferências, gestão de tarefas, notas inteligentes e assistente de IA para otimizar o fluxo de trabalho de equipes e indivíduos.

## 🚀 Tecnologias Utilizadas

### Frontend
- **Next.js 15.3.3** - Framework React para aplicações full-stack
- **React 18.3.1** - Biblioteca principal para interface do usuário
- **TypeScript** - Linguagem tipada para maior segurança no desenvolvimento
- **Tailwind CSS 3.4.1** - Framework CSS utilitário para estilização
- **shadcn/ui** - Biblioteca de componentes UI baseada em Radix UI
- **Lucide React** - Biblioteca de ícones

### Componentes UI
- **Radix UI** - Primitivos de UI acessíveis:
  - Accordion, Alert Dialog, Avatar, Checkbox, Collapsible
  - Dialog, Dropdown Menu, Label, Menubar, Popover
  - Progress, Radio Group, Scroll Area, Select, Separator
  - Slider, Switch, Tabs, Toast, Tooltip
- **React Beautiful DnD** - Drag and drop para gestão de tarefas
- **React Day Picker** - Seletor de datas
- **React Hook Form** - Gerenciamento de formulários
- **Recharts** - Biblioteca de gráficos

### Backend e Serviços
- **Firebase** - Plataforma backend:
  - **Firestore** - Banco de dados NoSQL
  - **Firebase Auth** - Autenticação de usuários
  - **Firebase Hosting** - Hospedagem da aplicação
- **LiveKit** - Plataforma de videoconferência em tempo real
- **Google AI (Gemini)** - Inteligência artificial generativa
- **Genkit** - Framework para desenvolvimento de aplicações de IA

### Desenvolvimento
- **ESLint** - Linter para qualidade de código
- **PostCSS** - Processador CSS
- **npm-run-all** - Execução paralela de scripts

## 🏗️ Arquitetura da Aplicação

### Estrutura de Pastas
```
unehub/
├── ai/                    # Fluxos de IA e configurações
│   ├── flows/            # Fluxos específicos (chat, coaching, etc.)
│   ├── genkit.ts         # Configuração do Genkit
│   └── types.ts          # Tipos TypeScript para IA
├── app/                  # App Router do Next.js
│   ├── api/             # API routes
│   ├── login/           # Página de login
│   ├── meetings/        # Videoconferências
│   ├── notes/           # Gestão de notas
│   ├── profile/         # Perfil do usuário
│   ├── signup/          # Cadastro
│   ├── tasks/           # Gestão de tarefas
│   └── uneai/           # Chat com IA
├── components/          # Componentes reutilizáveis
│   ├── ui/             # Componentes UI do shadcn
│   └── ...             # Componentes específicos
├── context/            # Context providers (Auth, Meeting, Language)
├── hooks/              # Custom hooks
└── lib/                # Utilitários e configurações
```

### Funcionalidades Principais

#### 1. **Dashboard Inteligente**
- Visão geral de tarefas, agenda e notificações
- Gráficos de produtividade
- Sistema de notificações em tempo real

#### 2. **Gestão de Tarefas Avançada**
- Kanban board com drag & drop
- Checklist para tarefas complexas
- Histórico de atividades
- Filtros por responsável, categoria e prazo
- Progresso visual das tarefas

#### 3. **Videoconferências com IA**
- Salas de reunião virtuais (LiveKit)
- Chat em tempo real
- Transcrição automática
- Resumos inteligentes gerados por IA
- Integração com notas

#### 4. **Assistente de IA (UneAI)**
- Chat conversacional com Gemini AI
- Coaching diário motivacional
- Suporte em múltiplos idiomas
- Integração contextual com a plataforma

#### 5. **Sistema de Notas Inteligente**
- Categorização automática
- Integração com resumos de reuniões
- Busca e filtros avançados

#### 6. **Autenticação e Perfil**
- Login com email/senha
- Autenticação com Google
- Gerenciamento de perfil
- Sistema de permissões

## 🛠️ Setup do Projeto (Ambiente Virtual Python)

### Pré-requisitos
- Node.js 18+ 
- Python 3.8+ (para ambiente virtual)
- npm ou yarn
- Conta Firebase
- Conta LiveKit
- Chave API do Google Gemini

### 1. Criação do Ambiente Virtual Python

```bash
# Crie um ambiente virtual Python
python3 -m venv .venv

# Ative o ambiente virtual
# No Linux/macOS:
source .venv/bin/activate

# No Windows:
# .venv\Scripts\activate
```

### 2. Clone e Configuração Inicial

```bash
# Clone o repositório
git clone https://github.com/gabrieletno-svg/unehub.git
cd unehub

# Instale as dependências Node.js
npm install
```

### 3. Configuração das Variáveis de Ambiente

Crie um arquivo `.env.local` na raiz do projeto:

```bash
# Firebase Configuration (já configurado no next.config.ts)
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyDWugKlkr9O9OjiuN3rAajJGMhp399_4u8
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=studio-4756361283-9cf8c.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=studio-4756361283-9cf8c
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=studio-4756361283-9cf8c.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=796467256305
NEXT_PUBLIC_FIREBASE_APP_ID=1:796467256305:web:e187c13525a68b12b7c250

# LiveKit Configuration
NEXT_PUBLIC_LIVEKIT_URL=wss://unehub-o3guuxrr.livekit.cloud
LIVEKIT_API_KEY=seu_livekit_api_key_aqui
LIVEKIT_API_SECRET=seu_livekit_api_secret_aqui

# Google AI (Gemini) Configuration
GEMINI_API_KEY=sua_chave_api_gemini_aqui
```

### 4. Configuração dos Serviços Externos

#### Firebase
1. Acesse o [Firebase Console](https://console.firebase.google.com/)
2. Crie um novo projeto ou use o existente
3. Configure Authentication (Email/Password e Google)
4. Configure Firestore Database
5. Configure Hosting

#### LiveKit
1. Acesse [LiveKit Cloud](https://cloud.livekit.io/)
2. Crie uma conta e um projeto
3. Obtenha suas credenciais API
4. Configure no arquivo `.env.local`

#### Google AI (Gemini)
1. Acesse [Google AI Studio](https://makersuite.google.com/)
2. Crie uma chave API
3. Configure no arquivo `.env.local`

### 5. Execução do Projeto

```bash
# Desenvolvimento (Next.js + Genkit)
npm run dev

# Ou execute os serviços separadamente:

# Apenas Next.js
npm run dev:next

# Genkit (IA) em modo watch
npm run genkit:watch

# Produção
npm run build
npm start
```

### 6. Estrutura de Scripts Disponíveis

```json
{
  "dev": "next dev",
  "build": "NODE_ENV=production next build",
  "start": "npm-run-all --parallel start:next genkit:start",
  "start:next": "next start",
  "lint": "next lint",
  "typecheck": "tsc --noEmit",
  "genkit:start": "genkit start src/ai/dev.ts",
  "genkit:watch": "genkit start --watch src/ai/dev.ts"
}
```

## 🗄️ Estrutura do Banco de Dados (Firestore)

### Coleções Principais

#### `users`
```typescript
{
  uid: string,
  email: string,
  displayName: string,
  role: 'manager' | 'employee',
  createdAt: Timestamp
}
```

#### `tasks`
```typescript
{
  id: string,
  title: string,
  description: string,
  tag: string,
  dueDate: Timestamp | null,
  assignee: string,
  column: 'todo' | 'in-progress' | 'done',
  uid: string,
  order: number,
  createdAt: Timestamp,
  checklist?: ChecklistItem[],
  activity?: ActivityLog[]
}
```

#### `notes`
```typescript
{
  id: string,
  uid: string,
  content: string,
  category: 'Trabalho' | 'Pessoal' | 'Ideias' | 'Urgente' | 'Reunião',
  createdAt: Timestamp
}
```

#### `summaries`
```typescript
{
  id: string,
  uid: string,
  roomName: string,
  summary: string,
  createdAt: Timestamp
}
```

#### `agenda`
```typescript
{
  id: string,
  uid: string,
  title: string,
  category: string,
  time: string,
  date: Timestamp,
  createdAt: Timestamp
}
```

## 🔧 Configurações de Desenvolvimento

### TypeScript
O projeto usa TypeScript com configuração estrita. Arquivo `tsconfig.json` configurado para:
- Target ES2017
- Strict mode habilitado
- Path mapping para imports absolutos (`@/*`)

### Tailwind CSS
Configuração personalizada com:
- Dark mode baseado em classes
- Variáveis CSS customizadas
- Animações personalizadas
- Sistema de cores baseado em HSL

### ESLint e Formatação
- ESLint configurado para Next.js
- Ignorar erros durante build (configurado)
- TypeScript errors ignorados durante build

## 🚀 Deploy

### Firebase Hosting
```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login to Firebase
firebase login

# Deploy
firebase deploy
```

### Vercel (Alternativa)
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel
```

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma feature branch (`git checkout -b feature/nova-funcionalidade`)
3. Commit suas mudanças (`git commit -am 'Adiciona nova funcionalidade'`)
4. Push para a branch (`git push origin feature/nova-funcionalidade`)
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo `LICENSE` para mais detalhes.

## 🆘 Suporte

Para suporte e dúvidas:
- Abra uma issue no GitHub
- Entre em contato com a equipe de desenvolvimento

---

**Une Hub** - Transformando produtividade com tecnologia e inteligência artificial.
