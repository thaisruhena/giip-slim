# GIIP Slim · Banco de Projetos

Plataforma da GIIP (SPGG · Governo do Estado do Rio Grande do Sul) para análise ex ante simplificada de projetos de investimento: ficha-perfil, dois portões, parecer em semáforo nas quatro dimensões (Estratégica, Econômica, Financeira e Gerencial), motor econômico da AvaliaRS, histórico imutável e carteira priorizada.

**Versão 1 · uso interno da equipe GIIP.** Primeiro uso: teste retroativo com projetos do Funrigs.

| Documento | Para quê |
| --- | --- |
| [`docs/especificacao.md`](docs/especificacao.md) | Regras de negócio e critérios de aceite (fonte da verdade) |
| [`CLAUDE.md`](CLAUDE.md) | Instruções para o Claude Code construir e manter o sistema |
| [`docs/passo-a-passo.md`](docs/passo-a-passo.md) | Configurar GitHub e Supabase, publicar e manter |
| [`docs/prompts.md`](docs/prompts.md) | Prompts das etapas 0 a 4 |
| [`docs/design.md`](docs/design.md) | Identidade visual |
| [`supabase/schema.sql`](supabase/schema.sql) | Banco, regras de acesso e dados iniciais |
| [`docs/referencia/`](docs/referencia/) | Motor AvaliaRS de referência, casos e resultados esperados |
| [`modelos/`](modelos/) | Modelo de importação em lote e workflow de publicação |

Tecnologia: React + TypeScript + Vite · Supabase (Postgres, Auth, Storage) · GitHub Pages.

Responsável: Thaís Ruhena Vieira (SPGG/ASSEPLAN/SUPLAN).
