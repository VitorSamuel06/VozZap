# VozZap - Configuração do Supabase

## Passos para Configuração

### 1. Criar Projeto no Supabase
1. Acesse [supabase.com](https://supabase.com)
2. Crie uma nova conta ou faça login
3. Crie um novo projeto
4. Anote a URL e a chave anônima do projeto

### 2. Configurar Variáveis de Ambiente
Crie um arquivo `.env` na raiz do projeto com:

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima-aqui
```

### 3. Executar SQL no Editor do Supabase

Acesse o SQL Editor no painel do Supabase e execute os comandos abaixo:

#### Criar Tabelas

```sql
-- Tabela de Perfis
CREATE TABLE profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  full_name VARCHAR(100),
  bio TEXT,
  avatar_url TEXT,
  followers_count INTEGER DEFAULT 0,
  following_count INTEGER DEFAULT 0,
  posts_count INTEGER DEFAULT 0,
  is_private BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de Posts
CREATE TABLE posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(50),
  audio_url TEXT NOT NULL,
  duration INTEGER,
  visibility VARCHAR(20) DEFAULT 'public' CHECK (visibility IN ('public', 'followers', 'private')),
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de Follows
CREATE TABLE follows (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  follower_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  following_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(follower_id, following_id)
);

-- Tabela de Likes
CREATE TABLE likes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, post_id)
);

-- Tabela de Comments
CREATE TABLE comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de Conversations
CREATE TABLE conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user1_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  user2_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user1_id, user2_id)
);

-- Tabela de Messages
CREATE TABLE messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  message_type VARCHAR(20) DEFAULT 'text' CHECK (message_type IN ('text', 'audio')),
  audio_url TEXT,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### Habilitar Row Level Security (RLS)

```sql
-- Profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles são visíveis publicamente" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "Usuários podem atualizar próprio perfil" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Usuários podem inserir próprio perfil" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Posts
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Posts visíveis conforme visibilidade" ON posts
  FOR SELECT USING (
    visibility = 'public'
    OR user_id = auth.uid()
    OR (visibility = 'followers' AND EXISTS (
      SELECT 1 FROM follows
      WHERE following_id = posts.user_id AND follower_id = auth.uid()
    ))
  );

CREATE POLICY "Usuários autenticados podem criar posts" ON posts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar próprios posts" ON posts
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir próprios posts" ON posts
  FOR DELETE USING (auth.uid() = user_id);

-- Follows
ALTER TABLE follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Follows são visíveis publicamente" ON follows
  FOR SELECT USING (true);

CREATE POLICY "Usuários podem seguir outros" ON follows
  FOR INSERT WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Usuários podem parar de seguir" ON follows
  FOR DELETE USING (auth.uid() = follower_id);

-- Likes
ALTER TABLE likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Likes são visíveis publicamente" ON likes
  FOR SELECT USING (true);

CREATE POLICY "Usuários podem curtir" ON likes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem descurtir" ON likes
  FOR DELETE USING (auth.uid() = user_id);

-- Comments
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Comentários são visíveis publicamente" ON comments
  FOR SELECT USING (true);

CREATE POLICY "Usuários autenticados podem comentar" ON comments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar próprios comentários" ON comments
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem excluir próprios comentários" ON comments
  FOR DELETE USING (auth.uid() = user_id);

-- Conversations
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Conversas visíveis para participantes" ON conversations
  FOR ALL USING (auth.uid() = user1_id OR auth.uid() = user2_id);

-- Messages
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Mensagens visíveis para participantes" ON messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE id = conversation_id
      AND (user1_id = auth.uid() OR user2_id = auth.uid())
    )
  );

CREATE POLICY "Participantes podem enviar mensagens" ON messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (
      SELECT 1 FROM conversations
      WHERE id = conversation_id
      AND (user1_id = auth.uid() OR user2_id = auth.uid())
    )
  );
```

### 4. Criar Storage Buckets

No painel do Supabase, vá em Storage e crie os seguintes buckets:

1. **avatars** (público)
2. **audio-posts** (público)
3. **chat-audios** (privado)

#### Configurar Políticas de Storage

Para cada bucket, configure as políticas de acesso:

**Avatars:**
```sql
-- Leitura pública
CREATE POLICY "Avatares são públicos" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

-- Upload apenas do próprio avatar
CREATE POLICY "Usuários podem fazer upload do próprio avatar" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Atualização apenas do próprio avatar
CREATE POLICY "Usuários podem atualizar próprio avatar" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Exclusão apenas do próprio avatar
CREATE POLICY "Usuários podem excluir próprio avatar" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
```

**Audio Posts:**
```sql
-- Leitura pública
CREATE POLICY "Áudios de posts são públicos" ON storage.objects
  FOR SELECT USING (bucket_id = 'audio-posts');

-- Upload apenas de próprios áudios
CREATE POLICY "Usuários podem fazer upload de áudios" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'audio-posts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Exclusão apenas de próprios áudios
CREATE POLICY "Usuários podem excluir próprios áudios" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'audio-posts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
```

**Chat Audios:**
```sql
-- Leitura apenas para usuários autenticados
CREATE POLICY "Áudios de chat para participantes" ON storage.objects
  FOR SELECT USING (bucket_id = 'chat-audios' AND auth.uid() IS NOT NULL);

-- Upload de áudios de chat
CREATE POLICY "Usuários podem enviar áudios no chat" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'chat-audios'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
```

### 5. Habilitar Realtime (opcional)

No painel do Supabase, vá em Database > Replication e habilite Realtime para as tabelas:
- posts
- messages
- likes
- comments

### 6. Instalar Dependências e Executar

```bash
npm install
npm run dev
```

## Funcionalidades Implementadas

✅ Sistema de autenticação completo (login/cadastro)
✅ Criação e edição de perfil com avatar
✅ Publicação de áudios com título, descrição e categoria
✅ Feed de publicações com player de áudio
✅ Sistema de curtidas e comentários
✅ Sistema de seguir/deixar de seguir
✅ Explorar posts por categoria
✅ Busca de posts
✅ Sistema de mensagens diretas
✅ Tema claro/escuro
✅ Interface responsiva (mobile-first)
✅ Realtime em posts e mensagens

## Tecnologias Utilizadas

- **Frontend:** React + TypeScript + Vite
- **Styling:** Tailwind CSS + shadcn/ui
- **Backend:** Supabase (Auth, Database, Storage, Realtime)
- **Routing:** React Router v6
- **Icons:** Lucide React

## Próximos Passos (Opcional)

- Adicionar gravação de áudio diretamente no navegador
- Implementar notificações push
- Adicionar analytics e métricas
- Implementar sistema de verificação de conta
- Adicionar moderação de conteúdo
- Implementar compartilhamento de posts
