// Importação em lote do teste retroativo do Funrigs (especificação, "Importação em lote";
// modelo em modelos/importacao-funrigs.csv e modelos/LEIAME-importacao.md).
// Campos sem informação ficam vazios de propósito: a falta de resposta é o que o teste mede.

import {
  fichaVazia,
  ITENS_ESTUDOS,
  SITUACOES_ESTUDO,
  type FichaPerfil,
  type IdentificacaoProjeto,
  type SituacaoEstudo,
} from './fichaPerfil';
import { lerNumero } from './formatos';

export const COLUNAS_MODELO = [
  'codigo_origem', 'nome', 'orgao', 'eixo', 'regioes_funcionais', 'municipios', 'origem_recurso',
  'c1_problema', 'c1_indicador', 'c1_valor_base', 'c1_ano_base',
  'c2_publico_descricao', 'c2_quantidade', 'c2_unidade',
  'c3_ppa_programa', 'c3_ppa_acao',
  'c4_objetivo', 'c4_indicador', 'c4_meta', 'c4_ano_meta',
  'c5_ppp', 'c5_justificativa',
  'c6_alternativas',
  'c7_alternativa_preferida', 'c7_motivo',
  'c8_custo_investimento', 'c8_base_estimativa',
  'c9_fonte', 'c9_observacao',
  'c10_custeio_anual', 'c10_composicao',
  'c11_responsavel_nome', 'c11_cargo', 'c11_contato',
  'c12_estudo_viabilidade', 'c12_projeto_basico', 'c12_projeto_executivo', 'c12_licenca_ambiental', 'c12_terreno', 'c12_outros',
] as const;

export type LinhaPlanilha = Record<string, string>;

export interface ProjetoImportado {
  identificacao: IdentificacaoProjeto;
  campos: FichaPerfil;
  valorEstimado: number | null;
  custeioAnual: number | null;
  potencialPpp: boolean | null;
}

export interface ResultadoLinha {
  /** Número da linha na planilha (a linha 1 é o cabeçalho). */
  linha: number;
  nome: string;
  codigoOrigem: string;
  projeto: ProjetoImportado | null;
  erros: string[];
  avisos: string[];
}

export interface ContextoImportacao {
  orgaos: string[];
  regioes: string[];
  fontes: string[];
  /** Códigos de origem que já existem no banco. */
  codigosExistentes: Set<string>;
}

// ---------------------------------------------------------------- CSV

/** Lê CSV com separador ";" (ou ",", se não houver ";" no cabeçalho), aspas e quebras de linha dentro de aspas. */
export function lerCsv(texto: string): LinhaPlanilha[] {
  const t = texto.replace(/^\uFEFF/, '');
  const primeira = t.split(/\r?\n/, 1)[0] ?? '';
  const sep = primeira.includes(';') ? ';' : ',';
  const linhas: string[][] = [];
  let campo = '';
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (aspas) {
      if (ch === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) {
      linha.push(campo);
      campo = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = '';
    } else campo += ch;
  }
  if (campo !== '' || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  const [cabecalho = [], ...dados] = linhas;
  const chaves = cabecalho.map((c) => c.trim());
  return dados
    .filter((l) => l.some((v) => v.trim() !== ''))
    .map((l) => Object.fromEntries(chaves.map((k, i) => [k, (l[i] ?? '').trim()])));
}

// ---------------------------------------------------------------- Conversão

const lista = (s: string | undefined) =>
  (s ?? '')
    .split('|')
    .map((x) => x.trim())
    .filter(Boolean);

function normal(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** Converte e valida uma linha. Vazio é aceito; formato errado vira erro da linha. */
export function converterLinha(l: LinhaPlanilha, n: number, ctx: ContextoImportacao): ResultadoLinha {
  const erros: string[] = [];
  const avisos: string[] = [];
  const v = (k: string) => (l[k] ?? '').trim();

  const numero = (k: string, rotulo: string): number | null => {
    if (!v(k)) return null;
    const x = lerNumero(v(k));
    if (x === null) erros.push(`${rotulo}: "${v(k)}" não é um número.`);
    else if (x < 0) erros.push(`${rotulo} não pode ser negativo.`);
    return x;
  };
  const ano = (k: string, rotulo: string): string => {
    if (!v(k)) return '';
    if (!/^\d{4}$/.test(v(k))) erros.push(`${rotulo}: "${v(k)}" não é um ano com 4 dígitos.`);
    return v(k);
  };

  const codigoOrigem = v('codigo_origem');
  const nome = v('nome');
  if (/^EXEMPLO/i.test(codigoOrigem) || /^EXEMPLO/i.test(nome)) erros.push('Esta é a linha de exemplo do modelo: apague-a.');
  if (!nome) erros.push('Nome do projeto vazio.');

  // Órgão: sigla da lista (sem diferença de maiúsculas)
  const orgao = ctx.orgaos.find((o) => normal(o) === normal(v('orgao'))) ?? '';
  if (!v('orgao')) erros.push('Órgão vazio.');
  else if (!orgao) erros.push(`Órgão "${v('orgao')}" não está na lista de Parâmetros.`);

  const regioes = lista(v('regioes_funcionais'));
  const regioesFora = regioes.filter((r) => ctx.regioes.length && !ctx.regioes.some((x) => normal(x) === normal(r)));
  if (regioesFora.length) avisos.push(`Região fora da lista: ${regioesFora.join(', ')}.`);

  const origem = lista(v('origem_recurso'));
  const fontesCampo9 = lista(v('c9_fonte'));
  for (const f of [...origem, ...fontesCampo9]) {
    if (ctx.fontes.length && !ctx.fontes.some((x) => normal(x) === normal(f))) avisos.push(`Fonte "${f}" fora da lista de Parâmetros.`);
  }

  // Campo 5
  let ppp: boolean | null = null;
  if (v('c5_ppp')) {
    const p = normal(v('c5_ppp'));
    if (p === 'sim') ppp = true;
    else if (p === 'nao') ppp = false;
    else erros.push(`Campo 5 (PPP): use "sim" ou "não" (veio "${v('c5_ppp')}").`);
  }

  // Campo 6: "Nome :: custo | Nome :: custo"
  const alternativas: FichaPerfil['alternativas'] = [];
  for (const item of lista(v('c6_alternativas'))) {
    const [nomeAlt = '', custoTexto = ''] = item.split('::').map((x) => x.trim());
    const custo = custoTexto ? lerNumero(custoTexto) : null;
    if (custoTexto && custo === null) erros.push(`Campo 6: custo "${custoTexto}" da alternativa "${nomeAlt}" não é um número.`);
    const nn = normal(nomeAlt);
    alternativas.push({
      id: crypto.randomUUID(),
      nome: nomeAlt,
      descricao: '',
      custo,
      tipo: nn === 'nao fazer' ? 'nao_fazer' : nn === 'fazer menos' ? 'fazer_menos' : 'normal',
    });
  }

  // Campo 7: nome igual a uma das alternativas
  let preferida: string | null = null;
  if (v('c7_alternativa_preferida')) {
    const alt = alternativas.find((a) => normal(a.nome) === normal(v('c7_alternativa_preferida')));
    if (alt) preferida = alt.id;
    else erros.push(`Campo 7: "${v('c7_alternativa_preferida')}" não está entre as alternativas do campo 6.`);
  }

  // Campo 12
  const itens = Object.fromEntries(ITENS_ESTUDOS.map((i) => [i, null])) as FichaPerfil['estudos']['itens'];
  for (const item of ITENS_ESTUDOS) {
    const s = normal(v(`c12_${item}`)).replace(/\s+/g, '_');
    if (!s) continue;
    if ((SITUACOES_ESTUDO as readonly string[]).includes(s)) itens[item] = s as SituacaoEstudo;
    else erros.push(`Campo 12 (${item}): situação "${v(`c12_${item}`)}" inválida. Use nao_iniciado, em_andamento, concluido ou nao_se_aplica.`);
  }

  const quantidade = numero('c2_quantidade', 'Campo 2 (quantidade)');
  const custo = numero('c8_custo_investimento', 'Campo 8 (custo de investimento)');
  const custeio = numero('c10_custeio_anual', 'Campo 10 (custeio anual)');
  const anoBase = ano('c1_ano_base', 'Campo 1 (ano da linha de base)');
  const anoMeta = ano('c4_ano_meta', 'Campo 4 (ano da meta)');
  if (v('c1_valor_base') && lerNumero(v('c1_valor_base')) === null) avisos.push('Campo 1: valor da linha de base não é numérico.');
  if (v('c4_meta') && lerNumero(v('c4_meta')) === null) avisos.push('Campo 4: meta não é numérica.');
  if (!custo) avisos.push('Sem custo de investimento (campo 8): o projeto fica sem porte.');

  const campos = fichaVazia();
  campos.problema = { texto: v('c1_problema'), indicador: v('c1_indicador'), valorBase: v('c1_valor_base'), anoBase };
  campos.publico = { descricao: v('c2_publico_descricao'), quantidade, unidade: v('c2_unidade') };
  campos.ppa = { programaCodigo: '', programaNome: v('c3_ppa_programa'), acaoCodigo: '', acaoNome: v('c3_ppa_acao') };
  campos.objetivo = { texto: v('c4_objetivo'), indicador: v('c4_indicador'), meta: v('c4_meta'), anoMeta };
  campos.ppp = { potencial: ppp, justificativa: v('c5_justificativa') };
  campos.alternativas = alternativas;
  campos.preferida = { id: preferida, motivo: v('c7_motivo') };
  campos.custo = { valor: custo, ano: '', base: v('c8_base_estimativa') };
  campos.fontes = { lista: fontesCampo9, observacao: v('c9_observacao') };
  campos.custeio = { valorAnual: custeio, composicao: v('c10_composicao'), justificativaZero: '' };
  campos.responsavel = { nome: v('c11_responsavel_nome'), cargo: v('c11_cargo'), contato: v('c11_contato') };
  campos.estudos = { itens, outrosDescricao: '' };

  return {
    linha: n,
    nome,
    codigoOrigem,
    projeto: erros.length
      ? null
      : {
          identificacao: {
            nome,
            orgao,
            eixo: v('eixo'),
            regioesFuncionais: regioes,
            municipios: lista(v('municipios')),
            origemRecurso: origem,
            codigoOrigem,
          },
          campos,
          valorEstimado: custo,
          custeioAnual: custeio,
          potencialPpp: ppp,
        },
    erros,
    avisos,
  };
}

/** Converte todas as linhas e marca códigos de origem repetidos (no arquivo ou já cadastrados). */
export function converterPlanilha(linhas: LinhaPlanilha[], ctx: ContextoImportacao): ResultadoLinha[] {
  const faltando = COLUNAS_MODELO.filter((c) => linhas.length && !(c in linhas[0]!));
  const resultados = linhas.map((l, i) => converterLinha(l, i + 2, ctx));
  const vistos = new Map<string, number>();
  for (const r of resultados) {
    if (faltando.length) r.erros.unshift(`A planilha não segue o modelo: faltam as colunas ${faltando.join(', ')}.`);
    const c = r.codigoOrigem.trim().toLowerCase();
    if (c) {
      if (ctx.codigosExistentes.has(c)) r.erros.push(`Código de origem "${r.codigoOrigem}" já existe no Banco de Projetos.`);
      if (vistos.has(c)) r.erros.push(`Código de origem "${r.codigoOrigem}" repetido (linha ${vistos.get(c)}).`);
      else vistos.set(c, r.linha);
    }
    if (r.erros.length) r.projeto = null;
  }
  return resultados;
}

/** Texto do modelo (.csv) para baixar: só o cabeçalho, separador ";". */
export function cabecalhoModelo(): string {
  return COLUNAS_MODELO.join(';');
}
