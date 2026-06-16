-- ============================================================================
-- VozZap - Script SQL Completo para Configuração do Supabase
-- ============================================================================
-- INSTRUÇÕES IMPORTANTES:
-- 1. Execute este script completo no SQL Editor do Supabase
-- 2. Execute seção por seção se tiver muitos erros
-- 3. Após executar, verifique os GRANTs (seção 10.5)
-- 4. Se receber erro PGRST116 no login, re-execute o script completo
-- 5. O campo 'is_private' DEVE estar presente em todas as inserts de profile
-- ============================================================================

-- ============================================================================
-- 1. CRIAÇÃO DAS TABELAS
-- ============================================================================

-- Tabela de Perfis de Usuário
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

-- Tabela de Publicações de Áudio
CREATE TABLE posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(50),
  audio_url TEXT NOT NULL,
  duration INTEGER, -- em segundos
  cover_key TEXT,
  visibility VARCHAR(20) DEFAULT 'public' CHECK (visibility IN ('public', 'followers', 'private')),
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de Conexões entre Usuários (Follows)
CREATE TABLE follows (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  follower_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  following_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(follower_id, following_id)
);

-- Tabela de Curtidas
CREATE TABLE likes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, post_id)
);

-- Tabela de Comentários
CREATE TABLE comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de Conversas (Chat/Direct Messages)
CREATE TABLE conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user1_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  user2_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user1_id, user2_id)
);

-- Tabela de Mensagens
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

-- ============================================================================
-- 2. CRIAÇÃO DE ÍNDICES PARA PERFORMANCE
-- ============================================================================

CREATE INDEX idx_posts_user_id ON posts(user_id);
CREATE INDEX idx_posts_created_at ON posts(created_at DESC);
CREATE INDEX idx_posts_visibility ON posts(visibility);
CREATE INDEX idx_posts_category ON posts(category);

CREATE INDEX idx_follows_follower_id ON follows(follower_id);
CREATE INDEX idx_follows_following_id ON follows(following_id);

CREATE INDEX idx_likes_user_id ON likes(user_id);
CREATE INDEX idx_likes_post_id ON likes(post_id);

CREATE INDEX idx_comments_post_id ON comments(post_id);
CREATE INDEX idx_comments_user_id ON comments(user_id);

CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);
CREATE INDEX idx_messages_created_at ON messages(created_at DESC);

CREATE INDEX idx_conversations_user1_id ON conversations(user1_id);
CREATE INDEX idx_conversations_user2_id ON conversations(user2_id);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) - HABILITAR
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. RLS POLICIES - PROFILES
-- ============================================================================

-- Leitura pública de perfis
CREATE POLICY "Profiles são visíveis publicamente" ON profiles
  FOR SELECT USING (true);

-- Usuários podem inserir apenas seu próprio perfil
CREATE POLICY "Usuários podem inserir próprio perfil" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Usuários podem atualizar apenas seu próprio perfil
CREATE POLICY "Usuários podem atualizar próprio perfil" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Usuários podem deletar apenas seu próprio perfil
CREATE POLICY "Usuários podem deletar próprio perfil" ON profiles
  FOR DELETE USING (auth.uid() = id);

-- ============================================================================
-- 5. RLS POLICIES - POSTS
-- ============================================================================

-- Leitura: posts públicos, próprios posts, ou posts de quem segue (se followers-only)
CREATE POLICY "Posts visíveis conforme visibilidade" ON posts
  FOR SELECT USING (
    visibility = 'public'
    OR user_id = auth.uid()
    OR (visibility = 'followers' AND EXISTS (
      SELECT 1 FROM follows
      WHERE following_id = posts.user_id AND follower_id = auth.uid()
    ))
  );

-- Inserção: apenas usuários autenticados podem criar posts
CREATE POLICY "Usuários autenticados podem criar posts" ON posts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Atualização: apenas próprios posts
CREATE POLICY "Usuários podem atualizar próprios posts" ON posts
  FOR UPDATE USING (auth.uid() = user_id);

-- Exclusão: apenas próprios posts
CREATE POLICY "Usuários podem excluir próprios posts" ON posts
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 6. RLS POLICIES - FOLLOWS
-- ============================================================================

-- Leitura pública de follows
CREATE POLICY "Follows são visíveis publicamente" ON follows
  FOR SELECT USING (true);

-- Usuários podem seguir outros (inserir follow)
CREATE POLICY "Usuários podem seguir outros" ON follows
  FOR INSERT WITH CHECK (auth.uid() = follower_id);

-- Usuários podem parar de seguir (deletar follow)
CREATE POLICY "Usuários podem parar de seguir" ON follows
  FOR DELETE USING (auth.uid() = follower_id);

-- ============================================================================
-- 7. RLS POLICIES - LIKES
-- ============================================================================

-- Leitura pública de likes
CREATE POLICY "Likes são visíveis publicamente" ON likes
  FOR SELECT USING (true);

-- Usuários podem curtir posts
CREATE POLICY "Usuários podem curtir" ON likes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Usuários podem descurtir posts
CREATE POLICY "Usuários podem descurtir" ON likes
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 8. RLS POLICIES - COMMENTS
-- ============================================================================

-- Leitura pública de comentários
CREATE POLICY "Comentários são visíveis publicamente" ON comments
  FOR SELECT USING (true);

-- Usuários autenticados podem comentar
CREATE POLICY "Usuários autenticados podem comentar" ON comments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Usuários podem atualizar próprios comentários
CREATE POLICY "Usuários podem atualizar próprios comentários" ON comments
  FOR UPDATE USING (auth.uid() = user_id);

-- Usuários podem excluir próprios comentários
CREATE POLICY "Usuários podem excluir próprios comentários" ON comments
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================================
-- 9. RLS POLICIES - CONVERSATIONS
-- ============================================================================

-- Conversas visíveis apenas para participantes
CREATE POLICY "Conversas visíveis para participantes" ON conversations
  FOR ALL USING (auth.uid() = user1_id OR auth.uid() = user2_id);

-- ============================================================================
-- 10. RLS POLICIES - MESSAGES
-- ============================================================================

-- Mensagens visíveis apenas para participantes da conversa
CREATE POLICY "Mensagens visíveis para participantes" ON messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE id = conversation_id
      AND (user1_id = auth.uid() OR user2_id = auth.uid())
    )
  );

-- Participantes podem enviar mensagens
CREATE POLICY "Participantes podem enviar mensagens" ON messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (
      SELECT 1 FROM conversations
      WHERE id = conversation_id
      AND (user1_id = auth.uid() OR user2_id = auth.uid())
    )
  );

-- ============================================================================
-- 10.5 GRANT PERMISSIONS - PERMISSÕES PARA USUÁRIOS AUTENTICADOS
-- ============================================================================

-- Conceder permissões na tabela profiles
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

-- Conceder permissões na tabela posts
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated;

-- Conceder permissões na tabela follows
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;

-- Conceder permissões na tabela likes
GRANT SELECT, INSERT, DELETE ON public.likes TO authenticated;

-- Conceder permissões na tabela comments
GRANT SELECT, INSERT, UPDATE, DELETE ON public.comments TO authenticated;

-- Conceder permissões na tabela conversations
GRANT SELECT, INSERT ON public.conversations TO authenticated;

-- Conceder permissões na tabela messages
GRANT SELECT, INSERT, UPDATE ON public.messages TO authenticated;

-- ============================================================================
-- 11. STORAGE BUCKETS
-- ============================================================================
-- IMPORTANTE: Execute estes comandos no SQL Editor OU crie os buckets
-- manualmente na interface do Supabase Storage
-- ============================================================================

-- Bucket para avatares dos usuários (público)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Bucket para áudios das publicações (público)
INSERT INTO storage.buckets (id, name, public)
VALUES ('audio-posts', 'audio-posts', true)
ON CONFLICT (id) DO NOTHING;

-- Bucket para áudios do chat (privado)
INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-audios', 'chat-audios', false)
ON CONFLICT (id) DO NOTHING;

-- Bucket para capas de áudio (público)
INSERT INTO storage.buckets (id, name, public)
VALUES ('audio-covers', 'audio-covers', true)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 12. STORAGE POLICIES - AVATARS BUCKET
-- ============================================================================

-- Leitura pública de avatares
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

-- ============================================================================
-- 13. STORAGE POLICIES - AUDIO POSTS BUCKET
-- ============================================================================

-- Leitura pública de áudios de posts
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

-- ============================================================================
-- 13.1 STORAGE POLICIES - AUDIO COVERS BUCKET
-- ============================================================================

-- Leitura pública de capas de áudio
CREATE POLICY "Capas de áudio públicas" ON storage.objects
  FOR SELECT USING (bucket_id = 'audio-covers');

-- Upload apenas de capas pelos próprios usuários
CREATE POLICY "Usuários podem fazer upload de capas" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'audio-covers'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Exclusão apenas de próprias capas
CREATE POLICY "Usuários podem excluir próprias capas" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'audio-covers'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- 14. STORAGE POLICIES - CHAT AUDIOS BUCKET
-- ============================================================================

-- Leitura apenas para usuários autenticados
CREATE POLICY "Áudios de chat para participantes" ON storage.objects
  FOR SELECT USING (bucket_id = 'chat-audios' AND auth.uid() IS NOT NULL);

-- Upload de áudios de chat
CREATE POLICY "Usuários podem enviar áudios no chat" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'chat-audios'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- 15. FUNÇÕES E TRIGGERS
-- ============================================================================

-- Função para incrementar contador de posts
CREATE OR REPLACE FUNCTION increment_posts_count(user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE profiles
  SET posts_count = posts_count + 1
  WHERE id = user_id;
END;
$$;

-- Função para atualizar contadores de follows
CREATE OR REPLACE FUNCTION update_follow_counts()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Incrementar following_count do follower
    UPDATE profiles SET following_count = following_count + 1
    WHERE id = NEW.follower_id;
    
    -- Incrementar followers_count do following
    UPDATE profiles SET followers_count = followers_count + 1
    WHERE id = NEW.following_id;
    
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    -- Decrementar following_count do follower
    UPDATE profiles SET following_count = GREATEST(following_count - 1, 0)
    WHERE id = OLD.follower_id;
    
    -- Decrementar followers_count do following
    UPDATE profiles SET followers_count = GREATEST(followers_count - 1, 0)
    WHERE id = OLD.following_id;
    
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- Trigger para atualizar contadores de follows
DROP TRIGGER IF EXISTS on_follow_change ON follows;
CREATE TRIGGER on_follow_change
  AFTER INSERT OR DELETE ON follows
  FOR EACH ROW
  EXECUTE FUNCTION update_follow_counts();

-- Função para atualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Trigger para atualizar updated_at em profiles
DROP TRIGGER IF EXISTS on_profile_update ON profiles;
CREATE TRIGGER on_profile_update
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Trigger para atualizar updated_at em posts
DROP TRIGGER IF EXISTS on_post_update ON posts;
CREATE TRIGGER on_post_update
  BEFORE UPDATE ON posts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Trigger para atualizar updated_at em comments
DROP TRIGGER IF EXISTS on_comment_update ON comments;
CREATE TRIGGER on_comment_update
  BEFORE UPDATE ON comments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Função para atualizar contadores de posts quando um post é criado
CREATE OR REPLACE FUNCTION update_posts_count_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE profiles
  SET posts_count = posts_count + 1
  WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;

-- Trigger para incrementar posts_count quando um post é criado
DROP TRIGGER IF EXISTS on_post_created ON posts;
CREATE TRIGGER on_post_created
  AFTER INSERT ON posts
  FOR EACH ROW
  EXECUTE FUNCTION update_posts_count_on_insert();

-- Função para atualizar contadores de posts quando um post é deletado
CREATE OR REPLACE FUNCTION update_posts_count_on_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE profiles
  SET posts_count = GREATEST(posts_count - 1, 0)
  WHERE id = OLD.user_id;
  RETURN OLD;
END;
$$;

-- Trigger para decrementar posts_count quando um post é deletado
DROP TRIGGER IF EXISTS on_post_deleted ON posts;
CREATE TRIGGER on_post_deleted
  AFTER DELETE ON posts
  FOR EACH ROW
  EXECUTE FUNCTION update_posts_count_on_delete();

-- Função para atualizar contadores de likes
CREATE OR REPLACE FUNCTION update_likes_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE posts
    SET likes_count = likes_count + 1
    WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE posts
    SET likes_count = GREATEST(likes_count - 1, 0)
    WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- Trigger para atualizar likes_count
DROP TRIGGER IF EXISTS on_like_change ON likes;
CREATE TRIGGER on_like_change
  AFTER INSERT OR DELETE ON likes
  FOR EACH ROW
  EXECUTE FUNCTION update_likes_count();

-- Função para atualizar contadores de comentários
CREATE OR REPLACE FUNCTION update_comments_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE posts
    SET comments_count = comments_count + 1
    WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE posts
    SET comments_count = GREATEST(comments_count - 1, 0)
    WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- Trigger para atualizar comments_count
DROP TRIGGER IF EXISTS on_comment_change ON comments;
CREATE TRIGGER on_comment_change
  AFTER INSERT OR DELETE ON comments
  FOR EACH ROW
  EXECUTE FUNCTION update_comments_count();

-- ============================================================================
-- 16. HABILITAR REALTIME (OPCIONAL)
-- ============================================================================
-- Execute estes comandos para habilitar realtime nas tabelas
-- Ou habilite manualmente na interface do Supabase: Database > Replication
-- ============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE posts;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE likes;
ALTER PUBLICATION supabase_realtime ADD TABLE comments;
ALTER PUBLICATION supabase_realtime ADD TABLE follows;

-- ============================================================================
-- CONFIGURAÇÃO COMPLETA!
-- ============================================================================
-- Próximos passos:
-- 1. Verifique se todos os comandos foram executados sem erros
-- 2. Confirme que os buckets de storage foram criados
-- 3. Teste a autenticação criando um usuário de teste
-- 4. Configure as variáveis de ambiente no seu projeto
-- 5. Execute npm run dev e comece a usar o VozZap!
-- ============================================================================
