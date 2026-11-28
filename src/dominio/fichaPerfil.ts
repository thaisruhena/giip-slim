// Ficha-perfil (Portão 1): os 12 campos da GIIP Slim (especificação, seção "Ficha-perfil").
// A identificação (nome, órgão, eixo, regiões…) fica nas colunas de projetos;
// os 12 campos ficam em projetos.rascunho_perfil e são congelados em versoes no envio.

import { z } from 'zod';

export const ITENS_ESTUDOS = [
  'estudo_viabilidade',
  'projeto_basico',
  'projeto_executivo',
  'licenca_ambiental',
  'terreno',
  'outros',
] as const;
export type ItemEstudo = (typeof ITENS_ESTUDOS)[number];

export const NOME_ITEM_ESTUDO: Record<ItemEstudo, string> = {
  estudo_viabilidade: 'Estudo de viabilidade',
  projeto_basico: 'Projeto básico',
  projeto_executivo: 'Projeto executivo',
  licenca_ambiental: 'Licença ambiental',
  terreno: 'Terreno',
  outros: 'Outros',
};

export const SITUACOES_ESTUDO = ['nao_iniciado', 'em_andamento', 'concluido', 'nao_se_aplica'] as const;
export type SituacaoEstudo = (typeof SITUACOES_ESTUDO)[number];

export const NOME_SITUACAO_ESTUDO: Record<SituacaoEstudo, string> = {
  nao_iniciado: 'Não iniciado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  nao_se_aplica: 'Não se aplica',
};

export const TIPOS_ALTERNATIVA = ['normal', 'nao_fazer', 'fazer_menos'] as const;
export type TipoAlternativa = (typeof TIPOS_ALTERNATIVA)[number];

export const NOME_TIPO_ALTERNATIVA: Record<TipoAlternativa, string> = {
  normal: 'Alternativa',
  nao_fazer: 'Não fazer',
  fazer_menos: 'Fazer menos',
};

// Esquema tolerante: o rascunho pode estar incompleto ou vir de uma versão antiga do formulário.
// Campos ausentes ou com tipo errado viram o valor vazio.
const texto = z.string().catch('');
const numeroOuNulo = z.number().finite().nullable().catch(null);

const esquemaAlternativa = z.object({
  id: z.string().catch(() => crypto.randomUUID()),
  nome: texto,
  descricao: texto,
  custo: numeroOuNulo,
  tipo: z.enum(TIPOS_ALTERNATIVA).catch('normal'),
});

const situacaoOuNula = z.enum(SITUACOES_ESTUDO).nullable().catch(null);

export const esquemaFicha = z.object({
  problema: z.object({ texto, indicador: texto, valorBase: texto, anoBase: texto }).catch(() => ({
    texto: '',
    indicador: '',
    valorBase: '',
    anoBase: '',
  })),
  publico: z.object({ descricao: texto, quantidade: numeroOuNulo, unidade: texto }).catch(() => ({
    descricao: '',
    quantidade: null,
    unidade: '',
  })),
  ppa: z.object({ programaCodigo: texto, programaNome: texto, acaoCodigo: texto, acaoNome: texto }).catch(() => ({
    programaCodigo: '',
    programaNome: '',
    acaoCodigo: '',
    acaoNome: '',
  })),
  objetivo: z.object({ texto, indicador: texto, meta: texto, anoMeta: texto }).catch(() => ({
    texto: '',
    indicador: '',
    meta: '',
    anoMeta: '',
  })),
  ppp: z.object({ potencial: z.boolean().nullable().catch(null), justificativa: texto }).catch(() => ({
    potencial: null,
    justificativa: '',
  })),
  alternativas: z.array(esquemaAlternativa).catch(() => []),
  preferida: z.object({ id: z.string().nullable().catch(null), motivo: texto }).catch(() => ({ id: null, motivo: '' })),
  custo: z.object({ valor: numeroOuNulo, ano: texto, base: texto }).catch(() => ({ valor: null, ano: '', base: '' })),
  fontes: z.object({ lista: z.array(z.string()).catch(() => []), observacao: texto }).catch(() => ({ lista: [], observacao: '' })),
  custeio: z.object({ valorAnual: numeroOuNulo, composicao: texto, justificativaZero: texto }).catch(() => ({
    valorAnual: null,
    composicao: '',
    justificativaZero: '',
  })),
  responsavel: z.object({ nome: texto, cargo: texto, contato: texto }).catch(() => ({ nome: '', cargo: '', contato: '' })),
  estudos: z
    .object({
      itens: z
        .object(Object.fromEntries(ITENS_ESTUDOS.map((i) => [i, situacaoOuNula])) as Record<ItemEstudo, typeof situacaoOuNula>)
        .catch(() => Object.fromEntries(ITENS_ESTUDOS.map((i) => [i, null])) as Record<ItemEstudo, null>),
      outrosDescricao: texto,
    })
    .catch(() => ({
      itens: Object.fromEntries(ITENS_ESTUDOS.map((i) => [i, null])) as Record<ItemEstudo, null>,
      outrosDescricao: '',
    })),
});

export type FichaPerfil = z.infer<typeof esquemaFicha>;
export type Alternativa = FichaPerfil['alternativas'][number];

/** Lê o JSON salvo no banco e devolve uma ficha completa (campos ausentes ficam vazios). */
export function normalizarFicha(json: unknown): FichaPerfil {
  const base = json && typeof json === 'object' ? json : {};
  return esquemaFicha.parse(base);
}

export function fichaVazia(): FichaPerfil {
  return normalizarFicha({});
}

/** Identificação do projeto (colunas de projetos), congelada junto com a ficha no envio. */
export interface IdentificacaoProjeto {
  nome: string;
  orgao: string;
  eixo: string;
  regioesFuncionais: string[];
  municipios: string[];
  origemRecurso: string[];
  codigoOrigem: string;
}

/** Conteúdo congelado em versoes.conteudo quando a ficha é enviada ao Portão 1. */
export interface ConteudoVersaoPerfil {
  identificacao: IdentificacaoProjeto;
  campos: FichaPerfil;
}

/** "Porto Alegre, Canoas ,  Gravataí" → ["Porto Alegre", "Canoas", "Gravataí"]. */
export function lerListaTexto(texto: string): string[] {
  return texto
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s, i, lista) => s.length > 0 && lista.indexOf(s) === i);
}

export const NOMES_CAMPOS: Record<number, string> = {
  1: 'Problema e linha de base',
  2: 'Público atendido',
  3: 'Programa do PPA',
  4: 'Objetivo e indicador de resultado',
  5: 'Potencial de PPP',
  6: 'Alternativas consideradas',
  7: 'Alternativa preferida e motivo',
  8: 'Custo estimado de investimento',
  9: 'Fonte provável',
  10: 'Custeio anual estimado após a entrega',
  11: 'Responsável',
  12: 'Estudos e licenças necessários',
};
