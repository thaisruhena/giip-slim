# Identidade visual · GIIP Slim (versão 1)

Direção: **sofisticada e limpa**. Parece um relatório técnico bem diagramado, não um painel de TI. Muito espaço em branco, uma cor de marca usada com parcimônia, tipografia que faz o trabalho pesado, números impecáveis. O manual do Governo do RS pode ser aplicado depois trocando só os tokens abaixo.

## Nome e assinatura

- Nome no topo: **GIIP Slim** em serifa + "Banco de Projetos" em caixa pequena, espaçada.
- Rodapé discreto: "SPGG · Governo do Estado do Rio Grande do Sul · versão 1".

## Tokens (implementar em `src/styles/tokens.css`)

```css
:root {
  /* Superfícies */
  --papel:        #FAFAF7;   /* fundo geral, branco quente */
  --cartao:       #FFFFFF;
  --linha:        #E6E4DE;   /* bordas e divisórias de 1px */
  --linha-forte:  #CFCCC4;

  /* Texto */
  --tinta:        #1C1F23;   /* texto principal */
  --tinta-2:      #5A5F66;   /* secundário, rótulos */
  --tinta-3:      #8A8F96;   /* dicas, placeholders */

  /* Marca */
  --marca:        #0F4C5C;   /* petróleo profundo: botões primários, links, foco */
  --marca-suave:  #E7F0F1;   /* fundo de seleção, aba ativa */
  --detalhe:      #A8834E;   /* ocre, só em detalhes finos (fio sob o título, marcador) */

  /* Semáforo: sempre com texto e ícone, nunca só a cor */
  --verde:        #2F7A57;  --verde-fundo:    #E8F3EC;
  --amarelo:      #B7861F;  --amarelo-fundo:  #FAF1DC;
  --vermelho:     #A93E2C;  --vermelho-fundo: #F7E6E2;

  /* Tipografia */
  --fonte-titulo: "Source Serif 4", Georgia, serif;
  --fonte-texto:  "IBM Plex Sans", system-ui, sans-serif;
  --fonte-mono:   "IBM Plex Mono", ui-monospace, monospace;

  /* Escala (base 15px) */
  --t-xs: 12px; --t-s: 13px; --t-m: 15px; --t-l: 18px; --t-xl: 24px; --t-xxl: 32px;

  /* Espaço (múltiplos de 4) */
  --e-1: 4px; --e-2: 8px; --e-3: 12px; --e-4: 16px; --e-6: 24px; --e-8: 32px; --e-12: 48px;

  --raio: 6px;
  --sombra: 0 1px 2px rgba(28,31,35,.06);
}
```

Fontes: instalar com `@fontsource/source-serif-4`, `@fontsource/ibm-plex-sans` e `@fontsource/ibm-plex-mono` (arquivos servidos pelo próprio site, sem chamar o Google).

## Regras de uso

- **Títulos de tela** em serifa (`--t-xxl`), com um fio ocre de 32×2px abaixo. Seções em sans semibold `--t-l`.
- **Rótulos** em caixa pequena (`--t-xs`, letter-spacing .06em, `--tinta-2`).
- **Números**: sempre `font-variant-numeric: tabular-nums`, alinhados à direita, padrão brasileiro (`R$ 1.669.054`, `20,6%`). Valores grandes em painéis podem usar "R$ 11,2 mi".
- **Botões**: primário petróleo sólido com texto branco; secundário com borda `--linha-forte`; destrutivo/arquivar em texto vermelho com borda, nunca sólido. Um só botão primário por tela.
- **Cartões**: fundo branco, borda 1px `--linha`, sem sombra ou com `--sombra`. Nada de gradiente.
- **Semáforo**: selo com fundo suave + ponto + palavra ("● Verde", "● Amarelo", "● Vermelho"). Em tabelas, ponto + palavra curta.
- **Status**: selo neutro (fundo `--papel`, borda `--linha`), com o nome por extenso ("Em análise · Portão 1").
- **Porte**: etiqueta P / M / G com o nome no `title`; aviso de fronteira em ocre com ícone de atenção.
- **Régua 0–3**: quatro colunas lado a lado ao campo de nota; a coluna da nota escolhida fica com fundo `--marca-suave`.
- **Tabelas**: cabeçalho em caixa pequena, linhas com divisória fina, zebra só em tabelas longas, cabeçalho fixo ao rolar.
- **Gráficos** (Recharts): petróleo para a série principal, cinzas para as demais, cores do semáforo só quando o gráfico é de semáforo. Sem grade pesada; rótulos diretos quando couber.
- **Foco** visível: anel 2px `--marca` com 2px de afastamento.
- **Layout**: barra lateral estreita (Painel, Banco de Projetos, Parâmetros) + conteúdo com largura máxima de 1200px. Cabe em 1280×800.

## Tom dos textos

Português direto e institucional. Botões com verbo ("Enviar para o Portão 1", "Registrar parecer"). Mensagens de erro dizem o que fazer ("Preencha a meta e o ano da meta para enviar"). Sem emojis.
