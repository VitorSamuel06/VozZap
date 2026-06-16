# Solução para Erro PGRST116 - "Cannot coerce the result to a single JSON object"

## 🔴 O que é o erro PGRST116?

Este erro ocorre quando você tenta fazer login e a aplicação não consegue encontrar o perfil do usuário. Acontece porque:

1. O `fetchProfile()` usa `.single()` que espera exatamente 1 resultado
2. Se não encontrar nenhum perfil, ele falha com PGRST116

## ✅ Soluções (Implementadas)

### 1. **Código React Atualizado** (`src/contexts/AuthContext.tsx`)
- ✓ Agora trata o erro PGRST116 especificamente
- ✓ Cria um perfil padrão se não encontrar
- ✓ Inclui o campo `is_private: false` obrigatoriamente

### 2. **Campo `is_private` Adicionado**
- ✓ Sempre incluído no INSERT de novo perfil
- ✓ Garante que o perfil é criado corretamente

### 3. **Permissões GRANT Adicionadas** (Seção 10.5 do SQL)
```sql
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
```

### 4. **Política RLS Melhorada**
- ✓ DELETE policy adicionada para perfis
- ✓ Qualquer usuário pode ver qualquer perfil (público)

## 🛠️ O que você precisa fazer:

### Passo 1: Execute o SQL Completo
```
1. Abra Supabase Dashboard
2. Vá para SQL Editor
3. Cole o conteúdo completo de `supabase-complete-setup.sql`
4. Execute tudo
```

### Passo 2: Recarregue a Aplicação
```bash
npm run dev
```

### Passo 3: Faça um Novo Cadastro
- Crie uma nova conta
- Faça login
- O erro deve desaparecer!

## 🐛 Se o erro AINDA persistir:

### Verifique no Supabase:
1. **Vá para:** Database > Tables > profiles
2. **Procure:** Por um perfil com seu ID de usuário
3. **Se não encontrar:** O INSERT do signup falhou

### Verifique os GRANTs:
```sql
-- Execute isso no SQL Editor:
SELECT grantee, privilege_type 
FROM information_schema.role_table_grants 
WHERE table_name='profiles';
```

### Teste Manual:
```sql
-- Execute isso para verificar:
SELECT * FROM profiles LIMIT 5;
```

## 📋 Checklist Final:

- [ ] Arquivo SQL executado completamente
- [ ] Seção de GRANT PERMISSIONS executada
- [ ] RLS Policies habilitadas
- [ ] Campo `is_private` presente em todos os INSERTs
- [ ] Aplicação recarregada no navegador
- [ ] Cache limpo (Ctrl+Shift+R ou Cmd+Shift+R)
- [ ] Novo usuário criado para testar
- [ ] Login funcionando sem erros

## 🚀 Se tudo funcionar:

O erro PGRST116 foi resolvido! Agora você pode:
- ✓ Criar novos usuários
- ✓ Fazer login com sucesso
- ✓ Ver o perfil carregado
- ✓ Acessar o feed e outras funcionalidades

---

**Dúvidas?** Verifique o console do navegador (F12) e procure por erros específicos.
