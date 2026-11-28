# Prompts prontos para o Claude Code

Cole um por vez, na ordem. Cada prompt pede primeiro um plano; só responda "pode seguir" depois de ler. Ao fim de cada etapa, confira os critérios de aceite da especificação no sistema publicado antes de passar para a próxima.

---

## Etapa 0 · Preparo

```
Leia o CLAUDE.md e docs/especificacao.md (seções "Requisitos não funcionais e tecnologia" e "Etapas de construção", Etapa 0) e docs/design.md.

Objetivo da Etapa 0: deixar o esqueleto publicado e o login funcionando.
1. Criar o projeto React + TypeScript (strict) + Vite na raiz do repositório, com base '/giip-slim/' no vite.config, HashRouter, ESLint, Vitest e os scripts dev, build, test e lint do CLAUDE.md.
2. Copiar modelos/github-deploy.yml para .github/workflows/deploy.yml e criar .github/workflows/ci.yml que roda lint, test e build em todo Pull Request.
3. Criar src/styles/tokens.css e global.css com a identidade de docs/design.md (fontes via @fontsource) e o layout base: barra lateral com Painel, Banco de Projetos e Parâmetros (telas vazias com título) e rodapé.
4. Criar src/dados/supabase.ts lendo VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY, e a tela Entrar com link mágico (signInWithOtp com shouldCreateUser: false, emailRedirectTo para a URL atual). Rotas protegidas: sem sessão, vai para Entrar. Depois do login, se o e-mail não estiver ativo em public.equipe (consultar com select; a RLS devolve vazio), mostrar "Seu e-mail não tem acesso. Fale com a equipe GIIP." e sair.
5. Uma página "Sobre" mostrando a versão e a data do build, para conferir se a publicação atualizou.
6. Garantir .gitignore e .env.example conforme o kit. Nenhuma chave no código.
O banco já foi criado com supabase/schema.sql — não altere o esquema nesta etapa.

Antes de codar, me mostre o plano (pastas, dependências, telas). Depois, trabalhe na branch etapa-0/preparo e abra um PR em português com "Como testar".
```

**Pronta quando:** a página abre em `https://SEU-USUARIO.github.io/giip-slim/`, o seu e-mail entra e um e-mail de fora não recebe link ou é barrado.

---

## Etapa 1 · Banco de Projetos e Portão 1

```
Etapa 1 da especificação (docs/especificacao.md): seções "Trilha por porte", "Ciclo de status", "Telas", "Ficha-perfil (Portão 1)", "Régua de notas 0 a 3" e "Parecer".

Entregas:
1. src/dominio com funções puras e testes Vitest: porte (cortes lidos de parametros_vigentes; aviso de fronteira de 10%), status (mapa de transições igual ao da função mudar_status do banco), semáforo, nota ponderada, validações dos 12 campos da ficha (incluindo o alerta para problema começando com "falta de" ou "construção de") e formatos pt-BR (moeda, percentual, data, leitura de número digitado "1.669.054,52").
2. Banco de Projetos: lista com busca e filtros (órgão, eixo, porte, status, semáforo), colunas de status, porte, semáforo e dias na etapa (a partir de eventos), botão Novo projeto e exportar lista em .xlsx/.csv.
3. Projeto · Resumo, Ficha-perfil e Histórico. A ficha salva em projetos.rascunho_perfil (pode salvar incompleta, mostra quantos campos faltam). "Enviar para o Portão 1" grava uma versão em versoes (JSON congelado, número sequencial), atualiza valor_estimado e chama mudar_status. Listas de órgãos, fontes, eixos e regiões vêm de parametros_vigentes.
4. Projeto · Parecer do Portão 1: notas 0–3 por dimensão com a régua da especificação ao lado, justificativa obrigatória, Financeira e Gerencial marcadas como preliminares, semáforo calculado (vem do banco), nota ponderada com os pesos vigentes, condições obrigatórias no amarelo (descrição, dimensão, prazo, responsável). Depois do parecer, oferecer o próximo status permitido conforme porte e semáforo (vermelho → Em reformulação).
5. Condições: marcar como cumprida exige evidência; vencidas destacadas.
6. Mudanças de status sempre pela função mudar_status (RPC), com motivo quando exigido; mostrar a mensagem de erro do banco em português.

Mostre o plano primeiro. Branch etapa-1/portao-1. PR com roteiro de teste que leve um projeto de teste a verde, outro a amarelo (com condição) e outro a vermelho.
```

**Pronta quando:** os três projetos de teste percorrem o fluxo com versões congeladas e eventos no histórico.

---

## Etapa 2 · Portão 2

```
Etapa 2 da especificação: seções "Proposta madura (Portão 2)", "Dupla nota nos grandes", "Documento do parecer" e a tela Parâmetros.

Entregas:
1. Projeto · Proposta madura (só médios e grandes, status Em estudos): parte da última versão da ficha e acrescenta os campos das 4 dimensões; árvore de problemas simples (causas, efeitos, meios, ações), cronograma físico-financeiro por ano, fontes por ano com situação, custeio por natureza por 10 anos, reserva %, riscos com mitigação. Cálculos automáticos da especificação (soma do cronograma com aviso acima de 5%, cobertura por fontes garantidas, custeio/investimento, maturidade). Salva em rascunho_proposta; envio grava versão fase 'proposta' e chama mudar_status.
2. Anexos: upload para o bucket "documentos" no caminho <projeto_id>/<versao_id ou geral>/<arquivo>, registro em anexos, lista com download por URL assinada. Sem apagar.
3. Parecer do Portão 2 e revisão independente nos grandes: o revisor registra as notas sem ver as do analista (a RLS já esconde; a tela deve explicar isso). Diferença de 2 pontos ou mais em qualquer dimensão → exigir parecer tipo 'consenso' com justificativa antes de seguir para Aguardando CGIP.
4. PDF do parecer com @react-pdf/renderer, com todos os itens da especificação; enviar ao bucket e preencher pareceres.pdf_caminho (o banco só aceita uma vez) e registrar em anexos com tipo 'parecer_pdf'.
5. Tela Parâmetros: ver valores vigentes e histórico; "Nova vigência" cria linha nova em parametros (nunca edita). Inclui cortes de porte, pesos, TSD, fatores de conversão, listas de órgãos, fontes, eixos e regiões.
6. Registrar a decisão do CGIP (Aguardando CGIP → Carteira priorizada / Em reformulação / Arquivado) com motivo.

Plano primeiro. Branch etapa-2/portao-2. PR com roteiro: um projeto médio e um grande percorrendo os dois portões, uma divergência de notas sinalizada e o PDF gerado.
```

---

## Etapa 3 · Motor econômico

```
Etapa 3 da especificação: seção "Motor da dimensão Econômica". A referência executável está em docs/referencia/ (leia o LEIAME.md de lá).

Entregas:
1. Portar docs/referencia/motor-avaliars.mjs para TypeScript em src/motor/ (tipos explícitos para entradas e saídas), sem mudar resultados. Parâmetros passam a vir de parametros_vigentes, mapeados para o formato PAR0.
2. Testes Vitest que carregam docs/referencia/casos-teste.json e comparam com docs/referencia/resultados-esperados.json (tolerância R$ 1 e 0,0001 na TIR), incluindo Protásio A1 VPL 1.669.054,52 e TIR 20,58%, e rodovia A2 VPL 11.221.575,33. Esses testes rodam no CI.
3. Tela Projeto · Avaliação econômica conforme o porte: pequeno = custo por beneficiário por ano (CAE ÷ beneficiários) por alternativa; médio = itens de custo por ano e categoria, VAC, CAE social, CAE por beneficiário e ranking; grande = custos e linhas de benefício, VPL, TIR, B/C, IVAN, sensibilidade, valores críticos, risco de desastre, emissões e os 19 alertas, com destaque para o peso do valor residual dos benefícios.
4. Cada cálculo salvo grava uma linha em avaliacoes_economicas com entradas, resultados, alertas e a cópia dos parâmetros usados.
5. Teto sugerido para a nota Econômica no Parecer (crítico aberto → máx. 1; mais de dois de atenção → máx. 2), com justificativa obrigatória acima do teto (o banco já exige).
6. Um botão "Carregar exemplo Protásio" que cria um projeto de teste marcado como teste_retroativo com os dados de referência, para treinar a equipe.

Plano primeiro. Branch etapa-3/motor. Não abra o PR com nenhum teste de referência falhando.
```

---

## Etapa 4 · Painel, carteira e teste do Funrigs

```
Etapa 4 da especificação: seções "Carteira priorizada e painel" e "Importação do Funrigs e exportações". Modelo de planilha em modelos/importacao-funrigs.csv e modelos/LEIAME-importacao.md.

Entregas:
1. Painel com os 8 indicadores da especificação (Recharts), filtros por eixo, órgão, porte, região funcional e origem do recurso, e alternância "carteira real" × "teste retroativo".
2. Carteira priorizada: verdes antes de amarelos, ordem pela nota ponderada (desempate IVAN nos grandes); simulação de orçamento por ano e fonte usando o acumulado do cronograma; ajuste manual de posição com justificativa obrigatória (registrar em eventos tipo 'outro'); exportar .xlsx.
3. Importação em lote (.csv e .xlsx) no Banco de Projetos: baixar modelo, prévia com erros por linha, confirmar; os projetos entram com teste_retroativo = true e status analise_p1, com a ficha numa versão 'perfil' nº 1 (campos vazios continuam vazios). Se precisar, crie uma função SQL em supabase/002_importacao.sql e me diga para rodar no SQL Editor.
4. Exportações: lista do Banco (.xlsx/.csv), tabelas para Power BI (projetos, pareceres, condições, eventos em .csv com chaves), projeto completo em JSON e backup geral em JSON.

Plano primeiro. Branch etapa-4/painel. PR com roteiro usando um arquivo de 5 projetos fictícios.
```

---

## Prompts avulsos úteis

**Corrigir algo que você viu no site**
```
No sistema publicado, na tela <nome>, quando eu <ação>, acontece <o que acontece>, mas deveria <o que esperava>. Investigue, me explique a causa em uma frase e proponha a correção numa branch com PR.
```

**Mudar uma regra**
```
Quero mudar a regra <qual> para <nova regra>. Primeiro atualize docs/especificacao.md, depois o código e os testes, tudo no mesmo PR. Me mostre antes o que vai mudar.
```

**Entender o que existe**
```
Me explique em português simples, sem código, como funciona hoje <parte do sistema> e onde isso está no repositório.
```

**Revisão de segurança antes de abrir para mais gente**
```
Faça uma revisão de segurança: procure chaves no código e no histórico do git, confira se toda tabela tem RLS e se as políticas batem com o CLAUDE.md, e liste o que mudaria para dar acesso a órgãos proponentes. Não altere nada; só o relatório.
```
