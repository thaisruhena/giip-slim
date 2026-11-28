# CLAUDE.md · Plataforma GIIP Slim

Guia para o Claude Code trabalhar neste repositório. Leia este arquivo inteiro antes de qualquer tarefa.
A fonte da verdade das regras de negócio é `docs/especificacao.md`. Se este arquivo e a especificação divergirem, vale a especificação — e avise a Thaís.

## O que é

Sistema web do Banco de Projetos da GIIP (SPGG/RS). A equipe GIIP registra projetos de investimento, aplica a análise GIIP Slim (4 dimensões, 2 portões, parecer em semáforo), arquiva tudo com histórico imutável e acompanha a carteira num painel. Primeiro uso: teste retroativo com 20–30 projetos do Funrigs; depois, piloto das contrapartidas do Propag em 2027.

## Quem decide

- **Responsável e aprovadora de toda mudança:** Thaís Ruhena Vieira (thaisruhena@gmail.com). Ela não é desenvolvedora: explique em português simples o que mudou e como testar.
- Nunca faça push direto na `main`. Trabalhe em branch (`etapa-1/ficha-perfil`, etc.), abra Pull Request com descrição em português e um roteiro "Como testar" de 3 a 6 passos clicáveis no site publicado ou no `npm run dev`.
- Antes de começar uma etapa, apresente um plano curto (arquivos, telas, tabelas afetadas) e espere o "pode seguir". A Thaís prefere revisar o plano antes da execução.
- Mudou uma regra de negócio? Atualize `docs/especificacao.md` no mesmo PR e destaque isso na descrição.

## Stack (não troque sem aprovação)

| Camada | Escolha |
| --- | --- |
| Front-end | React 18 + TypeScript (strict) + Vite |
| Rotas | `react-router-dom` com **HashRouter** (GitHub Pages não tem rewrite de rotas) |
| Dados, login, arquivos | Supabase: Postgres + Auth (link mágico por e-mail, fluxo PKCE) + Storage, via `@supabase/supabase-js` |
| Publicação | GitHub Pages por GitHub Actions (`.github/workflows/deploy.yml`) |
| Testes | Vitest (unitários do motor e das regras); Playwright só se a Thaís pedir |
| Formulários/validação | `react-hook-form` + `zod` |
| Gráficos | Recharts |
| PDF do parecer | `@react-pdf/renderer` (gerado no navegador e enviado ao Storage) |
| Planilhas | `xlsx` (SheetJS) para importação/exportação |
| Estilo | CSS Modules + variáveis CSS de `src/styles/tokens.css` (ver `docs/design.md`). Sem Tailwind, sem biblioteca de componentes pesada |

Evite dependências novas além dessas; se precisar, justifique no plano.

## Segurança — regras inegociáveis

1. O repositório é **público**. Nunca commite segredos. No front entram só `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (a publishable key é pública por desenho; a proteção é a RLS).
2. A chave `service_role` do Supabase **nunca** aparece no código, em `.env` versionado, em workflow ou em log. Se precisar de operação administrativa, gere o SQL e peça para a Thaís rodar no SQL Editor do Supabase.
3. Toda tabela tem RLS ligada. Acesso só para e-mails ativos em `equipe` (função `public.eh_equipe()` em `supabase/schema.sql`). Não confie em checagem só na tela.
4. `versoes`, `pareceres` e `eventos` são **append-only** (triggers bloqueiam UPDATE/DELETE). Projetos são arquivados, nunca apagados.
5. Login: `signInWithOtp` com `shouldCreateUser: false` — e-mails fora da equipe não recebem link. Mesmo assim, a RLS é a barreira real.
6. Não registre dados de projetos em `console.log` em produção.

## Estrutura de pastas esperada

```
src/
  app/            # rotas, layout, provedores (AuthProvider, QueryClient se usado)
  telas/          # uma pasta por tela da especificação (Painel, BancoProjetos, Projeto/*, Parametros, Entrar)
  componentes/    # UI reutilizável (Botao, Campo, Semaforo, Regua, TabelaNumerica…)
  dominio/        # regras puras, sem React e sem Supabase: porte.ts, status.ts, semaforo.ts, notaPonderada.ts, validacoesFicha.ts
  motor/          # motor econômico AvaliaRS em TS (Etapa 3), puro e testado
  dados/          # cliente Supabase e funções de acesso (projetos.ts, versoes.ts…)
  styles/         # tokens.css, global.css
docs/             # especificação, design, prompts, referência do motor
supabase/         # schema.sql e migrações numeradas (002_…sql)
modelos/          # modelo de planilha de importação
```

Regra de ouro: **regra de negócio mora em `src/dominio` e `src/motor`, como funções puras com teste.** Telas só chamam essas funções.

## Regras de negócio (resumo — detalhes na especificação)

**Porte** (valor = custo total de investimento a preços de mercado, campo 8 da ficha):
- Pequeno ≤ R$ 10 mi · Médio > 10 e ≤ 100 mi · Grande > R$ 100 mi. Cortes vêm de `parametros` (`corte_pequeno_medio`, `corte_medio_grande`), com vigência.
- Aviso "perto do limite de porte" quando o valor está a menos de 10% de um corte (|valor − corte| / corte < 0,10).
- Mudança de porte gera evento no histórico; pequeno que vira médio passa a exigir Portão 2.

**Trilha:** pequeno = só Portão 1, decide o parecer GIIP. Médio = Portões 1 e 2, decide CGIP. Grande = Portões 1 e 2 + revisão independente com dupla nota, decide CGIP.

**Status** (valores do enum no banco): `rascunho`, `analise_p1`, `reformulacao`, `estudos`, `analise_p2`, `revisao_independente`, `aguardando_cgip`, `carteira`, `loa`, `arquivado`. Transições permitidas = tabela "Ciclo de status" da especificação; implemente como mapa em `src/dominio/status.ts` e teste cada transição proibida. Toda transição grava evento (de, para, motivo, autor, data). Reabrir arquivado exige motivo.

**Semáforo** (calculado, nunca escolhido): vermelho se alguma nota = 0; amarelo se nenhuma 0 e ao menos uma = 1; verde se todas ≥ 2. Amarelo obriga ao menos uma condição; condição aberta bloqueia envio ao próximo portão e entrada na LOA.

**Nota ponderada** (0–100): `(pE·E + pEc·Ec + pF·F + pG·G) / 3 × 100`, pesos de `parametros` (padrão 0,30/0,30/0,25/0,15). Só ordena projetos não vermelhos.

**Dupla nota (grandes):** revisor não vê notas do analista até salvar as suas; diferença ≥ 2 em qualquer dimensão → exige parecer de consenso com justificativa.

**Teto sugerido pelo motor para a nota Econômica:** alerta crítico aberto → máx. 1; mais de dois alertas de atenção → máx. 2. Nota acima do teto exige justificativa.

**Versões:** enviar ficha (Portão 1) ou proposta (Portão 2) cria linha em `versoes` com o JSON congelado. Edições posteriores criam nova versão; o parecer referencia a versão analisada.

## Motor econômico (Etapa 3)

- Referência executável: `docs/referencia/motor-avaliars.mjs` (JavaScript validado do protótipo). Porte para TypeScript em `src/motor/`, mantendo nomes e a lógica; pode reorganizar, não pode mudar resultado.
- Casos de teste: `docs/referencia/casos-teste.json`. Resultados esperados: `docs/referencia/resultados-esperados.json`.
- Testes obrigatórios (Vitest): Protásio A1 VPL social = R$ 1.669.054,52 e TIR = 20,58% (exibe 20,6%); A2 = 1.121.335,31; A3 = 1.501.673,45; rodovia A2 VPL = R$ 11.221.575,33 e TIR = 15,83%. Tolerância: R$ 1 e 0,0001 na TIR. Nenhum PR que mexa em `src/motor` pode ser aprovado com esses testes falhando.
- Parâmetros oficiais (TSD 8,5%, fatores de conversão, preço social do carbono) vêm da tabela `parametros`; os valores do seed reproduzem o `PAR0` da referência.

## Padrões de código e de interface

- Todo texto de interface, mensagem de erro, nome de tela, commit e PR em **português do Brasil**. Identificadores de código podem ser em português (preferível para termos de domínio: `porte`, `semaforo`, `fichaPerfil`).
- Números: `Intl.NumberFormat('pt-BR')`. Moeda `R$ 1.669.054`; percentuais `20,6%`; datas `dd/mm/aaaa`. Entrada de valores aceita "1.669.054,52" e "1669054.52".
- Use os helpers de `src/dominio/formatos.ts` (crie na Etapa 1) em vez de formatar à mão.
- Acessibilidade: contraste AA, foco visível, rótulos em todos os campos, navegação por teclado; tabelas numéricas alinhadas à direita com `font-variant-numeric: tabular-nums`.
- Layout cabe em 1280×800 sem rolagem lateral.
- Identidade visual em `docs/design.md`. Sofisticada e limpa: muito branco, uma cor de marca, tipografia cuidadosa, nada de gradientes chamativos ou sombras pesadas.

## Comandos

```bash
npm install          # instalar dependências
npm run dev          # rodar local em http://localhost:5173
npm run test         # testes (Vitest)
npm run build        # build de produção (usado pelo deploy)
npm run lint         # tsc --noEmit + eslint
```

Antes de abrir PR: `npm run lint && npm run test && npm run build` sem erros.

## Listas iniciais (seed em `supabase/schema.sql`)

- **Órgãos:** CM, DAER, PORTOS, SDR, SEAPI, SEDAC, SEDES, SEDUC, SEDUR, SEFAZ, SEHAB, SELT, SERG, SES, SOP, SPGG, SSP, UERGS (editáveis em Parâmetros).
- **Fontes de recurso no teste:** Tesouro, Funrigs (editáveis).
- **Eixos:** em aberto — usar provisoriamente os eixos do Funrigs; campo editável em Parâmetros.
- **Código do PPA:** texto livre até haver formato definido.

## Etapas

0 · Preparo → 1 · Banco de Projetos e Portão 1 → 2 · Portão 2 → 3 · Motor econômico → 4 · Painel, carteira e teste do Funrigs. Critérios de aceite na especificação. Prompts prontos em `docs/prompts.md`. Faça uma etapa por vez.

## Quando estiver em dúvida

Pergunte à Thaís com opções concretas (A/B) e uma recomendação. Não invente regra de negócio que não está na especificação; registre a dúvida em "Pontos em aberto" da especificação no PR.
