# Modelo de importação em lote (teste retroativo do Funrigs)

Arquivo: `importacao-funrigs.csv` — separador `;`, codificação UTF-8, abre direto no Excel. Uma linha por projeto. A linha `EXEMPLO-001` mostra o formato: apague-a antes de importar.

**Regra do teste:** preencha só o que está nos documentos que instruíram a aprovação no Funrigs. Campo sem informação fica **vazio de propósito** — a falta de resposta é o que o teste mede.

| Coluna | O que é | Formato |
| --- | --- | --- |
| codigo_origem | Nº da ação no Funrigs | texto |
| nome, orgao, eixo | Identificação | `orgao` = sigla da lista de Parâmetros (ex.: DAER) |
| regioes_funcionais, municipios, origem_recurso | Listas | vários valores separados por `|` (ex.: `RF1 | RF3`) |
| c1_… | Campo 1 · problema e linha de base | texto; valor e ano numéricos |
| c2_… | Campo 2 · público atendido | quantidade numérica |
| c3_… | Campo 3 · programa e ação do PPA | texto livre |
| c4_… | Campo 4 · objetivo, indicador, meta, ano | texto; meta e ano numéricos |
| c5_ppp | Campo 5 · potencial de PPP | `sim` ou `não` |
| c6_alternativas | Campo 6 · alternativas | `Nome :: custo` separadas por `|` (ex.: `Não fazer :: 0 | Reforma :: 420.000`) |
| c7_… | Campo 7 · alternativa preferida e motivo | nome igual a uma das do campo 6 |
| c8_custo_investimento | Campo 8 · custo (define o porte) | número em reais, aceita `1.200.000` ou `1200000` |
| c9_… | Campo 9 · fonte provável | `Tesouro` ou `Funrigs` (vários com `|`) |
| c10_… | Campo 10 · custeio anual após a entrega | número em reais + composição |
| c11_… | Campo 11 · responsável | nome, cargo, contato |
| c12_… | Campo 12 · estudos e licenças | `nao_iniciado`, `em_andamento`, `concluido` ou `nao_se_aplica` |

Na importação, o sistema mostra a prévia com os erros por linha antes de gravar. Os projetos entram com status **Em análise · Portão 1** e a marca **teste retroativo**, fora da carteira real.

**Arquivo de teste:** `teste-5-projetos-ficticios.csv` traz 5 projetos fictícios (pequeno, médio e grande, alguns com campos vazios) e 1 linha com erros de propósito, para conferir a prévia. Não use em produção.
