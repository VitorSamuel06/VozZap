# 🎙️ VozZap - Rede Social de Áudios Curtos

<div align="center">

![VozZap](https://img.shields.io/badge/VozZap-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

</div>

## 📱 Sobre o Projeto

VozZap é uma rede social moderna focada em compartilhamento de áudios curtos, inspirada no hábito popular de enviar mensagens de voz em aplicativos de mensagem. Os usuários podem criar perfis, publicar áudios, interagir através de curtidas e comentários, seguir outros usuários e trocar mensagens diretas.

## ✨ Funcionalidades

### 🔐 Autenticação
- Login e cadastro de usuários
- Recuperação de senha
- Sessões seguras com Supabase Auth

### 👤 Perfis
- Criação e edição de perfil
- Upload de foto de perfil
- Bio personalizada
- Contadores de seguidores, seguindo e publicações
- Visualização de perfis de outros usuários

### 🎵 Publicações de Áudio
- Upload de arquivos de áudio (MP3, WAV, WebM, OGG)
- Título e descrição
- Categorização de conteúdo
- Controle de visibilidade (público, seguidores, privado)
- Player de áudio integrado com controles
- Edição e exclusão de próprias publicações

### 💬 Interações Sociais
- Sistema de curtidas
- Comentários em publicações
- Seguir/deixar de seguir usuários
- Feed personalizado com posts de usuários seguidos

### 🔍 Explorar
- Busca de posts por título ou descrição
- Filtro por categoria
- Posts em alta
- Sugestões de usuários para seguir

### 📨 Mensagens Diretas
- Chat em tempo real entre usuários
- Mensagens de texto
- Suporte para envio de áudios (preparado)
- Interface de chat moderna

### 🎨 Interface
- Design responsivo (mobile-first)
- Tema claro e escuro
- Cores inspiradas no WhatsApp (#25D366)
- Componentes UI modernos com shadcn/ui
- Navegação intuitiva

### ⚡ Tempo Real
- Atualização automática de feed
- Mensagens em tempo real
- Notificações de novas interações

## 🛠️ Tecnologias

### Frontend
- **React 18** - Biblioteca JavaScript para interfaces
- **TypeScript** - Tipagem estática
- **Vite** - Build tool e dev server
- **React Router v6** - Roteamento
- **Tailwind CSS** - Framework CSS utility-first
- **shadcn/ui** - Componentes UI reutilizáveis
- **Lucide React** - Ícones

### Backend & Infraestrutura
- **Supabase** - Backend as a Service
  - Authentication
  - PostgreSQL Database
  - Storage para arquivos
  - Realtime subscriptions
  - Row Level Security (RLS)

## 🚀 Como Executar

### Pré-requisitos
- Node.js 18+ instalado
- Conta no Supabase
- Git

### 1. Clone o repositório
```bash
git clone <url-do-repositorio>
cd vozzap
```

### 2. Instale as dependências
```bash
npm install
```

### 3. Configure o Supabase
Siga as instruções detalhadas no arquivo [SETUP_SUPABASE.md](./SETUP_SUPABASE.md)

Resumo:
1. Crie um projeto no Supabase
2. Execute os scripts SQL para criar tabelas
3. Configure as políticas RLS
4. Crie os buckets de storage
5. Configure as variáveis de ambiente

### 4. Configure as variáveis de ambiente
Crie um arquivo `.env` na raiz do projeto:
```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima-aqui
```

### 5. Execute o projeto
```bash
npm run dev
```

Acesse http://localhost:5173

### 6. Build para produção
```bash
npm run build
```

## 📁 Estrutura do Projeto

```
src/
├── components/
│   ├── ui/              # Componentes base (shadcn/ui)
│   ├── Auth/            # Autenticação
│   ├── Layout/          # Layout e navegação
│   ├── Feed/            # Feed de posts
│   ├── Post/            # Componentes de posts
│   ├── Profile/         # Perfil de usuário
│   ├── Explore/         # Página de exploração
│   └── Messages/        # Sistema de mensagens
├── contexts/
│   ├── AuthContext.tsx  # Contexto de autenticação
│   └── ThemeContext.tsx # Contexto de tema
├── lib/
│   ├── supabase.ts      # Cliente Supabase
│   └── utils.ts         # Funções utilitárias
├── types/
│   └── index.ts         # Definições TypeScript
├── App.tsx              # Componente principal
├── main.tsx             # Entry point
└── index.css            # Estilos globais
```

## 🎨 Paleta de Cores

```css
--verde-whatsapp: #25D366
--verde-escuro: #075E54
--cinza-claro: #ECE5DD
--branco: #FFFFFF
--grafite: #111827
```

## 📊 Banco de DADOS

### Tabelas
- **profiles** - Perfis de usuários
- **posts** - Publicações de áudio
- **follows** - Relações de seguir
- **likes** - Curtidas
- **comments** - Comentários
- **conversations** - Conversas
- **messages** - Mensagens

### Storage Buckets
- **avatars** - Fotos de perfil (público)
- **audio-posts** - Arquivos de áudio das publicações (público)
- **chat-audios** - Áudios do chat (privado)

## 🔒 Segurança

- Row Level Security (RLS) habilitado em todas as tabelas
- Políticas de acesso granulares
- Autenticação JWT com Supabase
- Validação de tipos com TypeScript
- Sanitização de inputs
- Storage com políticas de acesso por usuário

## 📱 Responsividade

A aplicação foi desenvolvida com abordagem mobile-first:
- Layout adaptativo para mobile, tablet e desktop
- Navegação bottom bar no mobile
- Menu lateral no desktop
- Componentes otimizados para touch
- Performance otimizada para conexões móveis

## 🌐 Deploy

### Vercel (Recomendado)
1. Conecte seu repositório GitHub
2. Configure as variáveis de ambiente
3. Deploy automático

### Outras Plataformas
- Netlify
- Firebase Hosting
- AWS Amplify

## 🤝 Contribuindo

Contribuições são bem-vindas! Por favor:
1. Faça um fork do projeto
2. Crie uma branch para sua feature (`git checkout -b feature/MinhaFeature`)
3. Commit suas mudanças (`git commit -m 'Adiciona MinhaFeature'`)
4. Push para a branch (`git push origin feature/MinhaFeature`)
5. Abra um Pull Request

## 📝 Licença

Este projeto está sob a licença MIT.

## 👨‍💻 Autor

Desenvolvido com ❤️ para a comunidade

## 🙏 Agradecimentos

- Design inspirado no WhatsApp
- shadcn/ui pelos componentes
- Supabase pelo backend incrível
- Comunidade React

---

<div align="center">
  <strong>VozZap - Sua voz, sua rede! 🎙️</strong>
</div>
>>>>>>> 82b4f9d (Initial commit)
