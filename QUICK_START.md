# 🚀 Guia Rápido - VozZap

## Início Rápido (5 minutos)

### 1️⃣ Clone e Instale
```bash
git clone <url-do-repositorio>
cd vozzap
npm install
```

### 2️⃣ Configure o Supabase

**Opção A: Configuração Completa (Recomendado)**
1. Acesse [supabase.com](https://supabase.com) e crie uma conta
2. Crie um novo projeto
3. No painel do Supabase, vá em Settings > API
4. Copie a URL do projeto e a chave anônima (anon key)
5. Crie um arquivo `.env` na raiz do projeto:
   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-anonima-aqui
   ```

**Opção B: Demo Rápido (Sem funcionalidades)**
- Mantenha o `.env` com valores placeholder
- A aplicação mostrará um aviso mas você pode ver a interface

### 3️⃣ Configure o Banco de Dados (Apenas Opção A)

1. No painel do Supabase, vá em SQL Editor
2. Copie e execute o conteúdo de `SETUP_SUPABASE.md` seção por seção:
   - Criar tabelas
   - Habilitar RLS
   - Criar triggers

### 4️⃣ Configure o Storage (Apenas Opção A)

1. No painel do Supabase, vá em Storage
2. Crie 3 buckets:
   - `avatars` (público)
   - `audio-posts` (público)
   - `chat-audios` (privado)
3. Configure as políticas de cada bucket (veja SETUP_SUPABASE.md)

### 5️⃣ Execute o Projeto
```bash
npm run dev
```

Acesse http://localhost:5173

## 📱 Primeiro Uso

### Criar Conta
1. Na tela inicial, clique em "Não tem conta? Cadastre-se"
2. Preencha:
   - Nome de usuário (único)
   - Nome completo
   - Email
   - Senha
3. Clique em "Criar conta"

### Configurar Perfil
1. Após login, clique no ícone de perfil
2. Clique em "Editar"
3. Adicione:
   - Foto de perfil
   - Bio
4. Salve as alterações

### Criar Primeira Publicação
1. Clique em "Criar" (ícone +)
2. Preencha:
   - Título
   - Descrição (opcional)
   - Categoria
   - Visibilidade
3. Clique em "Selecionar arquivo de áudio"
4. Escolha um arquivo de áudio (MP3, WAV, WebM ou OGG)
5. Clique em "Publicar"

### Explorar Conteúdo
1. Vá para a aba "Explorar"
2. Use a busca ou filtros de categoria
3. Ouça áudios de outros usuários
4. Curta e comente publicações
5. Siga usuários interessantes

### Mensagens
1. Vá para a aba "Mensagens"
2. Clique em uma conversa existente ou inicie nova
3. Digite e envie mensagens
4. Use em tempo real!

## 🎨 Recursos da Interface

### Tema Claro/Escuro
- Clique no ícone de lua/sol no topo
- Preferência salva automaticamente

### Navegação
- **Desktop:** Menu superior
- **Mobile:** Barra inferior
- Responsivo e touch-friendly

### Player de Áudio
- Play/Pause
- Barra de progresso interativa
- Exibição de duração
- Controles intuitivos

## 🐛 Problemas Comuns

### "Missing Supabase environment variables"
**Solução:** Configure o arquivo `.env` com suas credenciais do Supabase

### "Error fetching posts"
**Solução:** Verifique se as tabelas foram criadas e RLS está configurado

### "Upload failed"
**Solução:** Verifique se os buckets de storage foram criados e têm as políticas corretas

### Interface não carrega
**Solução:** 
1. Limpe o cache do navegador
2. Execute `npm run dev` novamente
3. Verifique o console do navegador para erros

### Áudio não reproduz
**Solução:**
1. Verifique se o bucket `audio-posts` está público
2. Confirme que o formato de áudio é suportado
3. Teste com outro navegador

## 📚 Documentação Adicional

- **SETUP_SUPABASE.md** - Configuração detalhada do backend
- **README.md** - Documentação completa do projeto
- **supabase-seed.sql** - Scripts SQL e triggers

## 💡 Dicas

1. **Áudios curtos funcionam melhor** - Mantenha entre 30s-2min
2. **Categorize corretamente** - Facilita descoberta
3. **Título descritivo** - Ajuda nas buscas
4. **Interaja** - Curta e comente para engajar
5. **Siga interesses** - Personalize seu feed

## 🆘 Suporte

- Veja os exemplos no código
- Consulte a documentação do Supabase
- Verifique os logs do console
- Revise as políticas RLS

## 🎉 Próximos Passos

1. ✅ Crie sua conta
2. ✅ Configure seu perfil
3. ✅ Publique seu primeiro áudio
4. ✅ Siga 3-5 usuários
5. ✅ Interaja com publicações
6. ✅ Experimente o chat

**Divirta-se no VozZap! 🎙️**
