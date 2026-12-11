// Tipos de entrada e saída do motor econômico da AvaliaRS.
// O formato da entrada (Caso) é o mesmo de docs/referencia/casos-teste.json.

export type Num = number | null | undefined;

export const ALTS = ['A1', 'A2', 'A3', 'A4'] as const;
export type Alt = (typeof ALTS)[number];

export const TIPOS_CUSTO = ['Investimento', 'Reposição', 'Operação e manutenção', 'Valor residual', 'Receita'] as const;
export type TipoCusto = (typeof TIPOS_CUSTO)[number];

/** Fonte da quantidade de um benefício: informada ou calculada por uma biblioteca setorial. */
export const FONTES_QUANTIDADE = {
  manual: 'Quantidade informada',
  edu_b1: 'Educação: egressos (emprego)',
  edu_b2: 'Educação: egressos (renda)',
  rod_4: 'Rodovia: custo operacional dos veículos',
  rod_6: 'Rodovia: tempo de viagem (velocidade 1)',
  rod_7: 'Rodovia: tempo de viagem (velocidade 2)',
  rod_8: 'Rodovia: tempo de viagem (velocidade 3)',
  rod_9: 'Rodovia: tempo de viagem (velocidade 4)',
  rod_10: 'Rodovia: efeitos indiretos',
  rod_11: 'Rodovia: acidentes evitados',
  rod_12: 'Rodovia: conservação evitada',
} as const;
export type FonteQuantidade = keyof typeof FONTES_QUANTIDADE;

export interface ParametrosProjeto {
  ano_base: Num;
  horizonte: Num;
  enfoque: 'Custo-benefício' | 'Custo-eficiência' | string;
  taxa_priv: Num;
}

export interface NoArvore {
  t: string;
  o?: string;
  acao?: string;
  subs?: NoArvore[];
}

export interface DadosProjetoMotor {
  problema?: string;
  arvore: { efeitos: NoArvore[]; causas: NoArvore[] };
  [campo: string]: unknown;
}

export interface Populacoes {
  unidade?: string;
  ref: Num;
  afetada: Num;
  objetivo: Num;
}

export interface Diagnostico {
  unidade?: string;
  usuarios_base: Num;
  ano_usuarios: Num;
  cresc: Num;
  coef?: Num;
  oferta_atual?: Num;
  oferta_otim: Num;
  capacidade: Num;
  [campo: string]: unknown;
}

export interface AlternativaCaso {
  nome?: string;
  desc?: string;
  tamanho?: string;
  local?: string;
  tecnologia?: string;
  vida?: Num;
  prazo?: string;
  /** Número de beneficiários, ou "edu" para usar a média da biblioteca de educação. */
  benef?: number | 'edu' | null;
  viavel?: 'Sim' | 'Não' | string;
}

export interface ItemCusto {
  alt: Alt | string;
  item?: string;
  tipo: TipoCusto | string;
  cat?: string;
  valor: Num;
  ini: Num;
  fim?: Num;
  /** Fator de conversão informado; se vazio, usa o da categoria. */
  fc?: Num | '';
  fonte?: string;
}

export interface LinhaBeneficio {
  alt: Alt | 'Todas' | string;
  nome?: string;
  classe?: string;
  unidade?: string;
  unit?: number | 'edu' | null;
  alfa?: number | 'edu' | null;
  ajuste?: number | 'edu' | 'FCP' | null;
  qual?: 'Alta' | 'Média' | 'Baixa' | string;
  fonte?: string;
  qtyvr?: number | 'edu' | null;
  src?: FonteQuantidade | string;
  q0?: Num;
  g?: Num;
  ano_ini?: Num;
  ano_fim?: Num;
}

/** Biblioteca setorial de educação profissional (campos do protótipo AvaliaRS). */
export interface BibliotecaEducacao {
  mat0?: Num; ano_mat?: Num; g?: Num; coef?: Num; sem?: Num; com?: Num; ini?: Num; concl?: Num; dur?: Num;
  conc1?: Num; dben?: Num; p0?: Num; e1?: Num; e2?: Num; e3?: Num; e4?: Num; e5?: Num; w0?: Num;
  r1?: Num; r2?: Num; r3?: Num; r4?: Num; r5?: Num; sal_ano?: Num; alfa?: Num;
  [campo: string]: unknown;
}

/** Biblioteca setorial de rodovias (em teste). Índices 0..2 = leves, ônibus, caminhões. */
export interface BibliotecaRodovia {
  ext?: Num; ano_cont?: Num; ini?: Num; g?: Num; ind?: Num; v0?: Num; vt?: Num; ac0?: Num; ac1?: Num; cac?: Num; cons0?: Num;
  tmda: Num[]; voc0: Num[]; voc1: Num[]; oc: Num[]; v1: Num[];
  [campo: string]: unknown;
}

/** Ameaça de desastre: exposição (E), vulnerabilidade (V), redução (R, fração) e medida. */
export interface Ameaca {
  E?: Num;
  V?: Num;
  R?: Num;
  medida?: string;
}

export interface Caso {
  titulo_caso?: string;
  param_proj: ParametrosProjeto;
  proj: DadosProjetoMotor;
  pop: Populacoes;
  diag: Diagnostico;
  otimizacao?: string;
  alts: AlternativaCaso[];
  custos: ItemCusto[];
  beneficios: LinhaBeneficio[];
  edu: BibliotecaEducacao;
  rod: BibliotecaRodovia;
  riscos: Record<string, Ameaca>;
  /** Emissões em tCO2e por alternativa e por ano relativo ("0", "1"…). */
  emissoes: Record<string, Record<string, Num>>;
  /** Indicadores ex post: [nome, tipo, unidade, linha de base, ano, meta, ano da meta, fonte, frequência, responsável]. */
  expost: (string | number | null)[][];
  /** Justificativas dos alertas, pela chave do alerta (primeiros 40 caracteres do texto). */
  justificativas: Record<string, string>;
  [campo: string]: unknown;
}

/** Parâmetros oficiais no formato PAR0 da referência, mais os fatores de conversão por categoria. */
export interface ParametrosMotor {
  tsd: number;
  sm: number;
  fcmoMaior: number;
  fcmoMenor: number;
  fcp: number;
  fcgp: number;
  umbral: number;
  f1: number;
  f3: number;
  psc: [number, number][];
  categorias: Record<string, number>;
}

export type StatusAlerta = 'OK' | 'INFO' | 'ATENÇÃO' | 'CRÍTICO' | 'JUSTIFICADO';

export interface Alerta {
  id: number;
  key: string;
  mod: string;
  txt: string;
  raw: Exclude<StatusAlerta, 'JUSTIFICADO'>;
  det: string;
  just: string;
  st: StatusAlerta;
}

export interface SemaforoAlertas {
  cr: number;
  at: number;
  ju: number;
  s: 'VERMELHO' | 'AMARELO' | 'VERDE';
}

export interface ResultadoAlternativa {
  a: Alt;
  k: number;
  act: boolean;
  nome: string;
  ben: number[];
  vrb: number[];
  inv: number[];
  rep: number[];
  op: number[];
  vra: number[];
  carb: number[];
  net: number[];
  cum: number[];
  pnet: number[];
  vpb: number;
  vpvr: number;
  vpbt: number;
  vinv: number;
  vrep: number;
  vop: number;
  vvra: number;
  vac: number;
  vcarb: number;
  vpl: number;
  tir: number | null;
  bc: number | null;
  cae: number;
  nb: number;
  caeb: number | null;
  ivan: number | null;
  pvr: number | null;
  rob: number | null;
  vplp: number;
  tirp: number | null;
  quad: string;
  crit: number;
  rank?: number;
}

export interface LinhaBeneficioCalculada extends LinhaBeneficio {
  src: string;
  unitV: number;
  alfaV: number;
  ajV: number;
  val: number[];
  vr: number;
  vp: number;
}

export interface ItemCustoCalculado extends ItemCusto {
  fcV: number;
  priv: number[];
  soc: number[];
}

export interface ResultadoMotor {
  H: number;
  base: number;
  ns: number[];
  cal: number[];
  df: number[];
  lines: LinhaBeneficioCalculada[];
  costs: ItemCustoCalculado[];
  alts: ResultadoAlternativa[];
  rec: ResultadoAlternativa | null;
  anoFim: number;
  alerts: Alerta[];
  sem: SemaforoAlertas;
}
