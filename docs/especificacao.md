# Especificação da plataforma GIIP Slim · versão 1

27/11/2026 · Thaís Ruhena Vieira (SPGG/ASSEPLAN/SUPLAN)

> Documento-guia do projeto. Toda mudança de regra é atualizada **primeiro aqui** e depois no código.
> Desenho do fluxo: [Whiteboard da plataforma GIIP Slim](https://claude.ai/artifact/Bk56Sb26VmDY9Fw1LkgMkA).

## Objetivo e escopo da versão 1

A versão 1 é o Banco de Projetos da GIIP funcionando: um sistema web em que a equipe GIIP registra projetos de investimento, aplica a análise GIIP Slim (quatro dimensões, dois portões, parecer em semáforo), arquiva tudo com histórico e acompanha a carteira num painel. Ela serve ao teste retroativo do Funrigs e ao piloto das contrapartidas do Propag em 2027.

### Decisões já tomadas

| Tema | Decisão |
| --- | --- |
| Quem usa | Só a equipe GIIP: cadastra, analisa, revisa e registra as decisões do CGIP |
| Papéis | Um papel único na versão 1; o sistema grava quem fez cada ação para permitir papéis depois |
| Valores de corte | Pequeno até R$ 10 milhões; médio de R$ 10 a 100 milhões; grande acima de R$ 100 milhões, configuráveis |
| Revisão independente | Feita por outro analista da equipe GIIP, só nos projetos grandes |
| Tecnologia | GitHub (código e publicação) + Supabase (login, banco e anexos), construído com Claude Code |
| Futuro | Se funcionar, migrar para a PROCERGS; por isso código e banco usam padrões comuns |

### Definições da Etapa 0 (27/11/2026)

- **Acesso inicial:** thaisruhena@gmail.com. Responsável pelo sistema e por aprovar as mudanças: Thaís Ruhena Vieira.
- **Órgãos (lista inicial):** CM, DAER, PORTOS, SDR, SEAPI, SEDAC, SEDES, SEDUC, SEDUR, SEFAZ, SEHAB, SELT, SERG, SES, SOP, SPGG, SSP e UERGS. A lista fica na tela de Parâmetros e pode ser atualizada.
- **Fontes de recurso no teste:** Tesouro e Funrigs (a lista é editável em Parâmetros).
- **Identidade visual:** própria, sofisticada e limpa (ver `docs/design.md`).
- **Supabase:** plano gratuito.

### Definições da Etapa 2 (28/11/2026)

- **Dupla nota sem divergência:** quando analista e revisor diferem em até 1 ponto em todas as dimensões, valem as notas do **analista**; a revisão fica no histórico como controle de qualidade. Com divergência (2 pontos ou mais em alguma dimensão), vale o **parecer de consenso**.
- **Revisor é outra pessoa:** o banco impede que o autor do parecer do analista registre a revisão independente do mesmo projeto.
- **Maturidade:** o anexo pode ser ligado a um item do checklist do campo 12 (coluna `anexos.item_checklist`); conta como maduro o item concluído e com anexo. Itens "não se aplica" ficam fora da conta.
- **Custeio anual após a entrega:** para o percentual sobre o investimento, usa-se a média dos anos preenchidos no custeio por natureza (até 10 anos).
- **Envio da proposta:** exige só o custo total (que pode mudar o porte); os demais itens aparecem no indicador de completude e pesam no parecer.

### Definições da Etapa 3 (11/12/2026)

- **Nível da avaliação econômica:** o porte define o nível **mínimo** (pequeno: custo por beneficiário; médio: custo-efetividade; grande: análise custo-benefício completa). A equipe pode escolher um nível mais completo, como no exemplo Protásio, que é pequeno pelo valor mas tem ACB completa.
- **Nível pequeno:** por alternativa, investimento (no ano base) e custeio anual (nos anos seguintes do horizonte), cada um com a categoria de custo para o fator de conversão; resultado = CAE social ÷ beneficiários.
- **Sensibilidade:** VPL da alternativa recomendada com benefícios −15% e −30%, custos +15% e +30% e taxa de desconto de 6% e 12%. **Valores críticos:** queda dos benefícios e alta dos custos que zeram o VPL, e a taxa que zera o VPL (a TIR).
- **Teto da nota Econômica:** vale quando o último cálculo salvo do projeto é a análise completa (os 19 alertas só se aplicam a ela). Alerta com justificativa escrita não conta como aberto, como na AvaliaRS.
- **Histórico de cálculos:** cada "Salvar cálculo" grava uma linha nova em `avaliacoes_economicas`, com entradas, resultados, alertas e a cópia dos parâmetros usados; a tela abre a partir do último cálculo salvo.

### Definições da Etapa 4 (11/12/2026)

- **Importação:** feita por uma função do banco (`supabase/006_importacao.sql`) que grava todas as linhas válidas de uma vez (ou todas, ou nenhuma). Linhas com erro aparecem na prévia e ficam de fora. Código de origem repetido (no arquivo ou já cadastrado) é erro; região ou fonte fora da lista é só aviso.
- **Desembolso sem cronograma:** projetos sem proposta madura (pequenos) entram na simulação e no gráfico "Carteira × orçamento" com o custo total no primeiro ano.
- **Custeio futuro:** da proposta, pelo custeio por natureza a partir do ano seguinte ao fim do cronograma; sem proposta, o custeio anual da ficha a partir do ano seguinte, por 10 anos. Somam os projetos em Carteira priorizada e Na LOA.
- **Carteira:** a fila traz os projetos em Carteira priorizada da carteira real (sem o teste retroativo), em tela própria no menu. A simulação percorre a fila e marca como "cabe" o projeto cujo desembolso acumulado não passa do orçamento acumulado em nenhum ano; quem não cabe é pulado. O ajuste manual de posição fica registrado como evento "outro" no histórico, com a justificativa.
- **Exportações:** os .csv (lista e Power BI) usam separador ";", vírgula decimal e UTF-8, como o Excel e o Power BI em português esperam. O backup geral em JSON traz as tabelas; os arquivos anexados ficam no armazenamento e não entram.

### Fora da versão 1

- Acesso dos órgãos proponentes e do CGIP com login próprio.
- Integração automática com sistemas de orçamento e PPA. Os códigos de programa e ação são digitados.
- Notificações por e-mail. O painel mostra os prazos vencidos.
- A fase de execução e a avaliação ex post completa. A versão 1 só registra a linha de base e as metas.

## Trilha por porte

O valor estimado do investimento define o porte, e o porte define o que o sistema exige. O porte é calculado sozinho a cada alteração de valor e fica visível no topo de cada projeto.

| Porte | Valor estimado | Portões | Dimensão Econômica | Revisão independente | Quem decide |
| --- | --- | --- | --- | --- | --- |
| Pequeno | Até R$ 10 mi | Só Portão 1 (ficha-perfil) | Custo por beneficiário | Não | Parecer da equipe GIIP |
| Médio | R$ 10 a 100 mi | Portão 1 e Portão 2 | Custo-efetividade (VAC, CAE por beneficiário) | Não | CGIP no Portão 2 |
| Grande | Acima de R$ 100 mi | Portão 1 e Portão 2 | ACB completa pelo Guia ACB (VPL, TIR, B/C) | Sim, por outro analista da GIIP | CGIP no Portão 2 |

### Regras

1. **Valor de referência:** o custo total de investimento a preços de mercado, informado na ficha-perfil e atualizado na proposta madura.
2. **Reclassificação:** se o valor muda e o projeto troca de porte, o sistema registra a mudança no histórico e passa a exigir o que o novo porte pede. Um pequeno que vira médio não vai direto para a carteira: precisa do Portão 2.
3. **Aviso de fronteira:** valor a menos de 10% de um corte mostra o aviso "perto do limite de porte".
4. **Cortes configuráveis:** os valores de corte ficam na tela de Parâmetros, com data de vigência, para calibrar depois do teste do Funrigs.

## Ciclo de status

Todo projeto está sempre em um único status. Cada mudança grava data, autor e motivo, e o painel conta quantos dias o projeto passou em cada etapa. Um vermelho em qualquer portão leva à reformulação.

| Status | Entra quando | Pode ir para |
| --- | --- | --- |
| Rascunho | O projeto é cadastrado | Em análise · Portão 1; Arquivado |
| Em análise · Portão 1 | A ficha-perfil é enviada (versão congelada) | Em estudos; Carteira priorizada (só pequenos); Em reformulação |
| Em reformulação | Parecer vermelho em qualquer portão | Rascunho da fase em que estava; Arquivado |
| Em estudos | Portão 1 verde ou amarelo (médios e grandes) | Em análise · Portão 2; Arquivado |
| Em análise · Portão 2 | A proposta madura é enviada (versão congelada) | Em revisão independente (grandes); Aguardando CGIP (médios); Em reformulação |
| Em revisão independente | Parecer do Portão 2 concluído num projeto grande | Aguardando CGIP; Em reformulação |
| Aguardando CGIP | O parecer e, nos grandes, a revisão estão prontos | Carteira priorizada; Em reformulação; Arquivado |
| Carteira priorizada | Aprovado no último portão exigido | Na LOA; Arquivado |
| Na LOA | O projeto entra no orçamento | Arquivado (ao concluir a obra) |
| Arquivado | Desistência, cancelamento, recusa ou conclusão | Rascunho (só por reabertura, com motivo) |

Um projeto aprovado com amarelo mantém o status e ganha condições em aberto (seção Parecer). O sistema não deixa enviar ao próximo portão com condição pendente. Nada é apagado: arquivar só tira o projeto das listas de trabalho.

## Telas

A versão 1 tem dez telas. A navegação parte do Banco de Projetos, e cada projeto abre numa página com abas.

| Tela | O que mostra e permite |
| --- | --- |
| Entrar | Login por e-mail (link mágico); só e-mails da lista da equipe GIIP entram |
| Painel | Indicadores da carteira (seção Painel), com filtros por eixo, órgão, porte, status e semáforo |
| Banco de Projetos | Lista de todos os projetos com busca, filtros, colunas de status, porte, semáforo e dias na etapa; botão Novo projeto; exportar lista; importar planilha |
| Projeto · Resumo | Cabeçalho com nome, órgão, porte, status e semáforo; próximos passos e condições em aberto; botões de mudar status |
| Projeto · Ficha-perfil | Os 12 campos, com indicador de completude e botão Enviar para o Portão 1 |
| Projeto · Proposta madura | Os campos das quatro dimensões (médios e grandes), com indicador de completude e botão Enviar para o Portão 2 |
| Projeto · Avaliação econômica | Custos, benefícios e indicadores calculados pelo motor da AvaliaRS, conforme o porte |
| Projeto · Parecer | Notas de 0 a 3 por dimensão com a régua ao lado, justificativa obrigatória, semáforo, condições do amarelo; nos grandes, a nota do revisor e o aviso de divergência |
| Projeto · Histórico e anexos | Linha do tempo de status, versões enviadas (abrir e comparar), pareceres e documentos anexados |
| Parâmetros | Valores de corte, pesos da carteira, taxa social de desconto, fatores de conversão, órgãos, eixos e fontes, com data de vigência |

Toda tela funciona num notebook de 13 polegadas sem rolagem lateral.

## Ficha-perfil (Portão 1)

A ficha-perfil tem os 12 campos da GIIP Slim, mais a identificação do projeto. Todos os 12 são obrigatórios para enviar ao Portão 1. O sistema aceita salvar incompleto e mostra quantos faltam.

**Identificação:** nome do projeto; órgão proponente (lista); eixo ou setor (lista); região funcional e municípios (lista múltipla); origem dos recursos pretendida (Tesouro, Funrigs; lista editável); código de origem, por exemplo o número da ação no Funrigs.

| Nº | Campo | Tipo | Validação |
| --- | --- | --- | --- |
| 1 | Problema e linha de base | Texto + indicador, valor e ano da linha de base | Texto com 50 caracteres ou mais; alerta se começar com "falta de" ou "construção de" |
| 2 | Público atendido | Descrição + quantidade + unidade | Quantidade maior que zero |
| 3 | Programa do PPA | Código e nome do programa e da ação | Texto livre até haver formato definido |
| 4 | Objetivo e indicador de resultado | Texto + indicador, meta e ano da meta | Meta e ano preenchidos |
| 5 | Potencial de PPP | Sim ou não + justificativa curta | Se sim, marca o projeto para envio à Secretaria de Parcerias |
| 6 | Alternativas consideradas | Lista: nome, descrição, custo estimado | Mínimo de 3, sendo uma "não fazer" ou "fazer menos" |
| 7 | Alternativa preferida e motivo | Escolha entre as do campo 6 + texto | Uma alternativa escolhida |
| 8 | Custo estimado de investimento | R$, preços do ano corrente, e base da estimativa | Define o porte |
| 9 | Fonte provável | Lista + observação | Pelo menos uma fonte |
| 10 | Custeio anual estimado após a entrega | R$ por ano + o que compõe (pessoal, manutenção, energia) | Zero só com justificativa |
| 11 | Responsável | Nome, cargo e contato no órgão | Nome e contato preenchidos |
| 12 | Estudos e licenças necessários | Checklist: estudo de viabilidade, projeto básico, projeto executivo, licença ambiental, terreno, outros; com situação (não iniciado, em andamento, concluído, não se aplica) | Todos os itens com situação marcada |

O envio congela a versão. Depois disso, mudanças geram uma nova versão, e o parecer continua ligado à versão que foi analisada.

## Proposta madura (Portão 2)

A proposta madura parte da ficha-perfil já preenchida e acrescenta o que cada dimensão exige. Vale só para médios e grandes. A ênfase do Portão 2 está nas dimensões Financeira e Gerencial.

| Dimensão | Pergunta | Campos |
| --- | --- | --- |
| Estratégica | O projeto é necessário? | Diagnóstico com linha de base (texto e anexos); árvore de problemas (causas, efeitos, meios, ações); populações de referência, afetada e objetivo; vínculo com PPA e metas de governo; escopo; indicadores de resultado com meta |
| Econômica | É a melhor forma de resolver o problema? | As 3 ou mais alternativas detalhadas, com tamanho, tecnologia e localização; custos e benefícios no motor da AvaliaRS (seção Motor); riscos e impactos ambientais; índice de risco de desastre e medidas |
| Financeira | O Estado consegue pagar a obra e o custeio? | Cronograma físico-financeiro por ano; fontes por ano com situação (garantida, prevista, a buscar); custeio anual após a entrega, por natureza, por 10 anos; reserva para contingências em %; impacto no custeio do órgão |
| Gerencial | O órgão consegue executar? | Equipe e responsável técnico; estágio do projeto (básico ou executivo); situação de licenças e terreno; modalidade de contratação e existência de fornecedores; riscos de execução com mitigação; plano de monitoramento e indicador de entrega |

### Cálculos automáticos da proposta

- Soma do cronograma por ano e conferência contra o custo total. Diferença acima de 5% gera aviso.
- Cobertura por fontes garantidas, em percentual do custo total.
- Custeio anual após a entrega como percentual do investimento, para comparar com projetos parecidos.
- Maturidade: percentual dos itens do checklist do campo 12 concluídos, com anexo.

## Régua de notas 0 a 3

Cada dimensão recebe uma nota de 0 a 3, sempre com justificativa escrita. A régua aparece ao lado do campo de nota, com os exemplos abaixo, para reduzir a diferença entre analistas. Os exemplos são uma primeira versão, a calibrar no teste do Funrigs.

| Nota | Significado geral |
| --- | --- |
| 0 | Sem resposta ou sem evidência |
| 1 | Resposta genérica, sem dados |
| 2 | Resposta com evidência, com lacunas que se resolvem na próxima fase |
| 3 | Resposta completa e verificável |

| Dimensão | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Estratégica | Problema não descrito ou descrito como falta da obra | Problema descrito sem números; vínculo ao PPA só citado | Linha de base com dado, mas sem fonte ou desatualizada; indicador sem meta | Linha de base com fonte e ano; programa e ação do PPA; indicador com meta e prazo |
| Econômica | Uma única alternativa, ou nenhuma | Alternativas citadas sem custo | 3 alternativas com custo, sem comparação de resultado | 3 ou mais alternativas, incluindo não fazer, comparadas por custo por beneficiário ou ACB conforme o porte |
| Financeira | Sem custo ou sem fonte | Custo global sem cronograma; custeio não estimado | Cronograma e fonte provável; custeio estimado sem detalhe | Cronograma anual, fontes por ano com situação, custeio detalhado e reserva |
| Gerencial | Sem responsável | Responsável nomeado; estágio dos estudos desconhecido | Projeto básico em andamento; licenças e terreno mapeados, com pendências | Projeto básico ou executivo concluído; licenças e terreno resolvidos; modalidade definida; plano de monitoramento |

### Dupla nota nos grandes

Nos projetos grandes, o revisor dá suas notas sem ver as do analista. Se alguma dimensão diferir em 2 pontos ou mais, o sistema sinaliza a divergência e pede uma nota de consenso, com justificativa. As duas notas originais ficam no histórico.

## Parecer

O semáforo sai das notas, nunca de uma escolha manual: qualquer dimensão com 0 dá vermelho. A nota ponderada só ordena projetos que já passaram nesse mínimo.

| Semáforo | Regra | Consequência no sistema |
| --- | --- | --- |
| Verde | Todas as dimensões com 2 ou 3 | Libera o próximo status |
| Amarelo | Nenhuma dimensão com 0 e ao menos uma com 1 | Libera o próximo status e obriga a registrar condições |
| Vermelho | Qualquer dimensão com 0 | Status Em reformulação; sem recurso de estudo nem de obra |

No Portão 1, as dimensões Financeira e Gerencial são preliminares: recebem nota, mas o parecer indica isso.

### Condições do amarelo

Cada condição tem descrição, dimensão, prazo, responsável no órgão e situação (aberta, cumprida com evidência, vencida). Uma condição aberta bloqueia o envio ao próximo portão e a entrada na LOA. O painel lista as vencidas.

### Nota ponderada

Os pesos vêm da tela de Parâmetros, por ano da LOA. O padrão é Estratégica 30%, Econômica 30%, Financeira 25% e Gerencial 15%.

```
Nota ponderada = (0,30·E + 0,30·Ec + 0,25·F + 0,15·G) / 3 × 100
```

A fórmula dá uma nota de 0 a 100.

### Documento do parecer

O sistema gera o parecer em PDF com: identificação, porte, portão, versão analisada, notas com justificativas, semáforo, condições, indicadores econômicos, analista e data. O PDF fica anexado ao histórico e não pode ser alterado.

## Motor da dimensão Econômica

O motor reaproveita os cálculos da AvaliaRS, já validados contra o trabalho do Grupo 2: VPL social de R$ 1.669.054 e TIR de 20,6% no caso Protásio. O porte decide quanto dele é exigido. A referência executável está em `docs/referencia/`.

| Porte | Entradas exigidas | Saídas |
| --- | --- | --- |
| Pequeno | Custo de investimento e custeio anual por alternativa; número de beneficiários | Custo por beneficiário por ano (CAE ÷ beneficiários) |
| Médio | Itens de custo por ano e por alternativa, com categoria | VAC e CAE social a preços sociais; CAE por beneficiário; ranking das alternativas |
| Grande | Itens de custo e linhas de benefício por ano; risco de desastre; emissões | VPL, TIR, B/C, IVAN, sensibilidade, valores críticos e os 19 alertas da AvaliaRS |

### Regras herdadas da AvaliaRS

- Reais constantes do ano 0; fluxos incrementais (com − sem projeto); situação base otimizada obrigatória.
- Preços sociais pelos fatores de conversão do Catálogo de Parâmetros (ME/Ipea, 2022), escolhidos por categoria de custo.
- Taxa social de desconto de 8,5%, editável só na tela de Parâmetros.
- Benefícios por linha: quantidade × valor unitário × atribuição (α) × ajuste, com biblioteca setorial (educação profissional; rodovias em teste) ou quantidade informada.
- Valor residual dos benefícios separado no fluxo, com alerta acima de 25% e 50% do VPL.
- Faixas de TIR do Catálogo de Parâmetros: abaixo de 5,7% inviável; até 8,4% inviável em princípio; de 8,5% a 11,4% viável com análise de risco probabilística; acima de 11,4% viável.

### Ligação com a nota

O motor não dá a nota da dimensão Econômica: quem dá é o analista. O motor sugere um teto. Com alerta crítico em aberto, a nota sugerida é no máximo 1; com mais de dois de atenção, no máximo 2. Dar nota acima do teto exige justificativa.

## Carteira priorizada e painel

A carteira é a lista dos projetos aprovados no último portão exigido, ordenados pela nota ponderada e comparados com o orçamento informado. O painel mostra a saúde do processo e da carteira na mesma tela.

### Carteira priorizada

- **Ordem:** verdes primeiro, depois amarelos, cada grupo pela nota ponderada (desempate pelo IVAN nos grandes).
- **Simulação de orçamento:** o usuário informa o valor disponível por ano e a fonte. A lista marca o que cabe pelo acumulado do cronograma, e não só pelo custo total.
- **Ajuste manual:** a equipe pode mover um projeto na fila com justificativa obrigatória, que aparece no relatório.

### Indicadores do painel

| Indicador | Como é calculado | Para que serve |
| --- | --- | --- |
| Projetos por status | Contagem, e valor somado, por status | Ver onde a fila está |
| Semáforo da carteira | Contagem por verde, amarelo, vermelho, por portão | Ver a qualidade do que chega |
| Dimensão que mais reprova | Contagem de notas 0 e 1 por dimensão | Orientar oficinas e apoio aos órgãos |
| Tempo por etapa | Mediana de dias em cada status | Achar gargalos |
| Condições vencidas | Condições do amarelo com prazo passado | Cobrar os órgãos |
| Custeio futuro acumulado | Soma do custeio anual após a entrega dos projetos da carteira, por ano, nos 10 anos seguintes | Mostrar ao Tesouro o peso futuro da carteira |
| Carteira × orçamento | Investimento acumulado por ano contra o disponível | Ver o que cabe |
| Teste retroativo do Funrigs | Distribuição de semáforos e dimensões que falham na amostra importada | O resultado da prova de conceito |

Todos os gráficos podem ser filtrados por eixo, órgão, porte, região funcional e origem do recurso.

## Modelo de dados

São nove tabelas num banco PostgreSQL. O conteúdo da ficha e da proposta fica num campo JSON versionado, para os formulários poderem mudar sem reescrever o banco. O que se filtra e soma no painel fica em colunas próprias. O script está em `supabase/schema.sql`.

| Tabela | Uma linha por | Campos principais |
| --- | --- | --- |
| equipe | Pessoa autorizada | e-mail, nome, ativo, papel ("giip" na versão 1) |
| projetos | Projeto | id, nome, órgão, eixo, região funcional, origem do recurso, código de origem, valor estimado, porte, status, semáforo atual, nota ponderada atual, custeio anual estimado, teste retroativo, criado por e em, atualizado em |
| versoes | Envio de ficha ou proposta | id, projeto, fase (perfil ou proposta), número, conteúdo (JSON), enviada por e em |
| avaliacoes_economicas | Cálculo do motor | id, projeto, versão, entradas (JSON), resultados (JSON), alertas (JSON), versão dos parâmetros |
| pareceres | Conjunto de notas | id, projeto, versão, portão, tipo (analista, revisor, consenso), notas e justificativas por dimensão, semáforo, nota ponderada, autor, data, arquivo PDF |
| condicoes | Condição do amarelo | id, parecer, projeto, descrição, dimensão, prazo, responsável, situação, evidência |
| eventos | Mudança de status ou ação relevante | id, projeto, de, para, motivo, autor, data |
| anexos | Documento | id, projeto, versão, tipo (estudo, licença, projeto básico, outro), nome, caminho no armazenamento, enviado por e em |
| parametros | Valor de parâmetro | chave, valor, início da vigência, fonte |

### Regras do banco

- Só e-mails ativos na tabela equipe leem ou escrevem qualquer coisa. Isso é feito com as regras de acesso por linha do próprio banco, e não só na tela.
- Versões enviadas, pareceres e eventos não podem ser alterados nem apagados, só acrescentados.
- Projetos são arquivados, nunca apagados.

## Importação do Funrigs e exportações

O teste retroativo precisa de 20 a 30 projetos do Funrigs cadastrados de uma vez. Por isso a versão 1 importa uma planilha e marca esses projetos como "teste retroativo", fora da carteira real.

### Importação em lote

A importação usa um modelo de planilha (.xlsx ou .csv; modelo em `modelos/importacao-funrigs.csv`), uma linha por projeto, com as colunas da identificação e dos 12 campos da ficha-perfil. O fluxo:

1. Baixar o modelo na tela do Banco de Projetos.
2. Preencher a partir dos documentos que instruíram a aprovação no Funrigs (número da ação, eixo, valor aprovado, órgão).
3. Enviar o arquivo. O sistema mostra uma prévia com erros por linha antes de gravar.
4. Confirmar. Os projetos entram com status Em análise · Portão 1 e a marca "teste retroativo".
5. A equipe dá as notas, e o painel mostra o resultado da amostra separado.

Campos sem informação nos documentos ficam vazios de propósito: a falta de resposta é justamente o que o teste mede (nota 0).

### Exportações

| O quê | Formato | Uso |
| --- | --- | --- |
| Lista do Banco de Projetos com filtros | .xlsx e .csv | Relatórios avulsos |
| Tabelas para o Power BI (projetos, pareceres, condições, eventos) | .csv, uma por tabela, com chaves | Painéis da SPGG |
| Parecer de um projeto | PDF | Instrução do processo e CGIP |
| Projeto completo | JSON | Backup e migração |
| Carteira priorizada | .xlsx | Envio ao Tesouro e à coordenação |

## Requisitos não funcionais e tecnologia

A tecnologia foi escolhida para ser barata no teste e fácil de migrar para a PROCERGS. Tudo usa padrões abertos e comuns.

| Camada | Escolha | Por quê |
| --- | --- | --- |
| Telas | React com TypeScript, empacotado com Vite | Padrão de mercado, fácil de manter e de transferir |
| Publicação | GitHub Pages, com publicação automática a cada mudança aprovada | Gratuito para repositório público |
| Dados, login e anexos | Supabase (PostgreSQL, autenticação por e-mail, armazenamento de arquivos) | Banco padrão, exportação simples, regras de acesso por linha |
| Código | Repositório no GitHub (depois numa organização com e-mail institucional) | Histórico de cada mudança |
| Construção | Claude Code, guiado por esta especificação no repositório | Cada mudança passa por revisão da Thaís antes de publicar |

### Requisitos

- **Segurança:** acesso só para e-mails da equipe; nenhuma chave secreta no código público; regras de acesso no banco.
- **Rastreabilidade:** toda ação grava autor e data; versões, pareceres e eventos são imutáveis.
- **Dados:** a SPGG autorizou código em repositório público e dados fora do ambiente do Estado. Backup semanal exportado em JSON.
- **Cálculos:** o motor econômico tem testes automáticos que reproduzem os exemplos da AvaliaRS. O caso Protásio precisa dar VPL de R$ 1.669.054 e TIR de 20,6%.
- **Usabilidade:** português em tudo; números no padrão brasileiro; funciona em notebook e tablet; contraste e navegação por teclado acessíveis.
- **Identidade visual:** própria, sofisticada e limpa na versão 1; o manual do Governo do RS pode ser aplicado depois.
- **Continuidade:** o plano gratuito do Supabase pausa projetos parados por uma semana, sem perder dados. Se o uso for contínuo, avaliar o plano pago.

## Etapas de construção e critérios de aceite

São cinco etapas, do preparo ao teste do Funrigs. Cada uma termina com algo usável e só é dada como pronta quando a Thaís confere os critérios abaixo no sistema publicado.

| Etapa | Entrega | Pronta quando |
| --- | --- | --- |
| 0 · Preparo | Repositório com esta especificação; projeto React publicado no GitHub Pages; banco criado no Supabase; login restrito | Uma página de teste abre no endereço público e o login aceita só e-mails da equipe |
| 1 · Banco de Projetos e Portão 1 | Cadastro, ficha-perfil de 12 campos, porte automático, régua e notas, semáforo, condições, status, histórico e lista com busca | Um projeto de teste vai do rascunho até verde, amarelo e vermelho, com versões congeladas e eventos gravados |
| 2 · Portão 2 | Proposta madura nas 4 dimensões, anexos, revisão independente com dupla nota, parecer em PDF, parâmetros | Um projeto médio e um grande percorrem os dois portões; a divergência de notas é sinalizada; o PDF sai completo |
| 3 · Motor econômico | Custo por beneficiário, custo-efetividade e ACB da AvaliaRS, com testes automáticos | O caso Protásio reproduz VPL de R$ 1.669.054 e TIR de 20,6%; a rodovia de teste reproduz VPL de R$ 11,22 milhões |
| 4 · Painel, carteira e teste do Funrigs | Painel, carteira priorizada com orçamento, importação em lote e exportações para o Power BI | A amostra de 20 a 30 projetos é importada e avaliada, e o painel mostra a distribuição dos semáforos |

### Como trabalhar com o Claude Code

1. Esta especificação está no repositório como o documento-guia do projeto.
2. Cada etapa é pedida separadamente, citando a seção correspondente (prompts prontos em `docs/prompts.md`).
3. O Claude Code propõe as mudanças. A Thaís revisa, testa no endereço publicado e aprova.
4. O que mudar de regra é atualizado primeiro aqui e depois no código, para o documento nunca ficar para trás.

## Pontos em aberto

Estes pontos não impedem começar, mas precisam de resposta antes da etapa indicada.

### Respondidos em 27/11/2026

| Ponto | Resposta |
| --- | --- |
| E-mails com acesso | thaisruhena@gmail.com; outros serão acrescentados depois |
| Responsável pelo sistema e por aprovar as mudanças | Thaís Ruhena Vieira |
| Aval da SPGG para código público e dados fora do ambiente do Estado | Sim |
| Identidade visual | Própria, sofisticada e limpa; o manual do Governo do RS não é necessário na versão 1 |
| Órgãos | Lista inicial na seção Objetivo e escopo; será atualizada |
| Fontes de recurso no teste | Tesouro e Funrigs |
| Plano do Supabase | Gratuito na versão 1 |

### Ainda em aberto (não impedem começar)

- [ ] Formato dos códigos do PPA (Etapa 1). Enquanto não houver, o campo aceita texto livre.
- [ ] Lista de eixos ou setores (Etapa 1). Proposta: usar os eixos do Funrigs para o teste.
- [ ] Exemplos da régua 0 a 3 revisados pela equipe (Etapa 2; calibrar de novo no teste do Funrigs).
- [ ] Pesos da nota ponderada "por ano da LOA": hoje seguem a data de vigência do parâmetro. Definir se cada parecer deve usar os pesos do ano da LOA a que o projeto concorre (Etapa 4).
- [ ] Itens obrigatórios da proposta madura para o envio ao Portão 2 (hoje só o custo total; os demais são indicador de completude).
- [ ] Amostra de 20 a 30 projetos do Funrigs, estratificada por eixo e porte (Etapa 4).

## Fontes

- GIIP Slim: proposta de análise simplificada de projetos de investimento na fase de elaboração (Suplan, nov. 2026)
- [Catálogo de Parâmetros, Anexo I do Guia ACB (ME/Ipea, 2022)](https://www.gov.br/mdic/pt-br/assuntos/choque-de-investimento-privado/avaliacao-socioeconomica-de-custo-beneficio-1/catalogo-de-parametros.pdf)
- [Guia Geral de Análise Socioeconômica de Custo-Benefício](https://bibliotecadigital.enap.gov.br/bitstream/1/7691/2/Guia%20ACB.pdf)
- [Planos do GitHub](https://docs.github.com/enterprise-cloud@latest/github/getting-started-with-github/githubs-products)
- [Supabase: pausa de projetos gratuitos](https://supabase.com/docs/guides/platform/free-project-pausing) e [preços](https://supabase.com/pricing)
- Protótipo AvaliaRS e planilha de exemplo (caso Protásio Alves, Grupo 2 ILPES/CEPAL)
