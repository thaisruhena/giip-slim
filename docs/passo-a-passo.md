# Passo a passo · da conta ao sistema no ar

Para a Thaís, sem precisar programar. Tempo estimado: 40 minutos até a Etapa 0 começar. Faça na ordem.

## 1. Criar o repositório no GitHub (5 min)

1. Entre em github.com com sua conta → botão **New** (novo repositório).
2. Nome: `giip-slim`. Visibilidade: **Public** (o GitHub Pages gratuito só publica repositório público; a SPGG autorizou). Marque **Add a README** e crie.
3. No repositório: **Add file → Upload files** → arraste **todo o conteúdo** da pasta `giip-slim` do kit (não a pasta em si: os arquivos e as pastas `docs`, `supabase`, `modelos`, o `CLAUDE.md` etc.). Confirme em **Commit changes**.
   - Arquivos que começam com ponto (`.gitignore`, `.env.example`) às vezes ficam ocultos no computador. Se não aparecerem, tudo bem: o Claude Code cria na Etapa 0.
4. **Settings → Pages → Build and deployment → Source: GitHub Actions.**

Depois, quando criar a organização institucional: **Settings → General → Transfer ownership** move o repositório com todo o histórico.

## 2. Criar o projeto no Supabase (10 min)

1. Em supabase.com → **New project**. Nome: `giip-slim`. Região: **South America (São Paulo)**. Crie uma senha forte do banco e guarde num gerenciador de senhas (não vai para o código).
2. Quando o projeto terminar de subir: menu **SQL Editor → New query** → abra `supabase/schema.sql` do kit, copie tudo, cole e clique **Run**. Deve aparecer "Success. No rows returned".
3. Confira em **Table Editor**: devem existir 9 tabelas (equipe, parametros, projetos, versoes, avaliacoes_economicas, pareceres, condicoes, eventos, anexos). Em `equipe` há uma linha com o seu e-mail; em `parametros`, 18 linhas.

## 3. Configurar o login (10 min)

1. **Authentication → Sign In / Providers**: deixe **Email** ligado. Desligue **Allow new users to sign up** (cadastro aberto). Assim só entra quem for convidado.
2. **Authentication → Users → Add user → Send invitation** → `thaisruhena@gmail.com`. Aceite o convite no e-mail.
3. **Authentication → URL Configuration**:
   - **Site URL:** `https://SEU-USUARIO.github.io/giip-slim/`
   - **Redirect URLs:** adicione `https://SEU-USUARIO.github.io/giip-slim/**` e `http://localhost:5173/**`
4. Guarde dois valores de **Project Settings → API** (ou **API Keys**):
   - **Project URL** (ex.: `https://abcd1234.supabase.co`)
   - **Publishable key** (começa com `sb_publishable_`)
   - ⚠️ A chave **service_role / secret** **nunca** é usada no projeto. Não copie, não cole em lugar nenhum.

> O serviço de e-mail embutido do Supabase tem limite baixo de envios por hora e é pensado para teste: em geral só entrega para e-mails da própria equipe da conta Supabase. Para os próximos colegas, convide-os também como membros da organização no Supabase ou, mais adiante, configure um SMTP próprio (Authentication → Emails → SMTP). Confira a regra atual na documentação do Supabase quando for adicionar gente.

## 4. Ligar o GitHub ao Supabase (3 min)

No repositório: **Settings → Secrets and variables → Actions → aba Variables → New repository variable**:

| Nome | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | o Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | a Publishable key |

(Ficam como "variáveis" porque são públicas por natureza; a proteção dos dados é a RLS do banco.)

## 5. Abrir o Claude Code no repositório (5 min)

- **Pelo navegador (mais simples):** claude.ai/code → conecte o GitHub quando pedir → escolha o repositório `giip-slim`.
- **Pelo computador:** app Claude para desktop (aba Code) ou terminal com `claude` dentro da pasta clonada.

O Claude Code lê o `CLAUDE.md` sozinho. Cole o prompt da **Etapa 0** de `docs/prompts.md`.

## 6. Ritmo de trabalho em cada etapa

1. Cole o prompt da etapa → o Claude Code devolve um **plano**. Leia e responda "pode seguir" ou peça ajustes.
2. Ele trabalha numa branch e abre um **Pull Request** com "Como testar".
3. Teste (no `npm run dev` que ele indicar, ou no endereço publicado depois do merge).
4. Aprovou? No GitHub: **Pull requests → o PR → Merge pull request**. A publicação roda sozinha (aba **Actions**) e em ~2 minutos o site atualiza em `https://SEU-USUARIO.github.io/giip-slim/`.
5. Não aprovou? Escreva no PR ou no Claude Code o que está errado, em linguagem normal.

## Tarefas de manutenção

**Adicionar uma pessoa à equipe** — SQL Editor:
```sql
insert into public.equipe (email, nome) values ('nome.sobrenome@spgg.rs.gov.br', 'Nome Sobrenome');
```
e depois **Authentication → Users → Add user → Send invitation** para o mesmo e-mail.

**Desativar uma pessoa** (o histórico dela continua):
```sql
update public.equipe set ativo = false where email = 'nome.sobrenome@spgg.rs.gov.br';
```

**Backup semanal**: até a Etapa 4 ter o botão de exportar JSON, use **Database → Backups** (o plano gratuito tem backup diário com retenção curta) ou peça ao Claude Code um script de exportação.

**Projeto pausado**: no plano gratuito, uma semana sem uso pausa o projeto (os dados ficam). Para reativar: abra o painel do Supabase → **Restore project**.

## O que nunca fazer

- Colar a chave `service_role`/`secret` no código, num PR, numa variável do GitHub ou numa conversa.
- Deixar o repositório com dados reais em arquivos (planilhas de projetos vão pela tela de importação, não pelo GitHub).
- Aprovar PR com testes falhando (a aba **Checks** do PR mostra ✓ ou ✗).
