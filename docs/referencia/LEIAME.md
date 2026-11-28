# Referência do motor econômico (AvaliaRS)

Estes arquivos são a **especificação executável** da dimensão Econômica. Não são código da aplicação: na Etapa 3 o Claude Code porta a lógica para TypeScript em `src/motor/` e prova, com testes, que os resultados batem.

| Arquivo | O que é |
| --- | --- |
| `motor-avaliars.mjs` | Motor do protótipo AvaliaRS validado: `calc(c, par)` (fluxos a preços sociais e privados, VPL, TIR, VAC, CAE, B/C, IVAN, ranking, valor residual) e os 19 alertas; `irr`, `PAR0` (parâmetros oficiais) |
| `casos-teste.json` | Entradas do caso Protásio Alves (Grupo 2 ILPES/CEPAL) e da rodovia de teste, mais a tabela de fatores de conversão por categoria de custo |
| `resultados-esperados.json` | Saídas que o motor em TypeScript precisa reproduzir (tolerância R$ 1 e 0,0001 na TIR) |

Valores-chave: Protásio A1 VPL social R$ 1.669.054,52 · TIR 20,58% · A2 R$ 1.121.335,31 · A3 R$ 1.501.673,45 · rodovia A2 VPL R$ 11.221.575,33 · TIR 15,83%.

Para rodar a referência: `node` com `import { calc, PAR0, setCategorias } from './motor-avaliars.mjs'` (chame `setCategorias(casos.categorias_fc)` antes de `calc`). Os casos precisam passar pela normalização que completa campos vazios (alternativas até A4, objetos `edu`, `rod`, `riscos`, `emissoes`) — use `normalizarCaso(caso)` exportada pelo próprio arquivo.

Atenção: a maior parte do VPL do caso Protásio vem do valor residual dos benefícios após o horizonte (alerta de 25%/50% do VPL). Isso é uma característica do caso, não um erro do motor.
