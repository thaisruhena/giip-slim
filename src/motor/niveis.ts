// Níveis da avaliação econômica conforme o porte (especificação, "Motor da dimensão Econômica").
// Definição da Etapa 3: o porte define o nível MÍNIMO; a equipe pode escolher um nível mais completo.

import type { Porte } from '../dominio/porte';
import type { Alerta, AlternativaCaso, Caso, ItemCusto, ResultadoMotor, SemaforoAlertas } from './tipos';
import { ALTS } from './tipos';

export type Nivel = 'pequeno' | 'medio' | 'completo';

export const NOME_NIVEL: Record<Nivel, string> = {
  pequeno: 'Custo por beneficiário (pequeno)',
  medio: 'Custo-efetividade (médio)',
  completo: 'Análise custo-benefício completa (grande)',
};

const ORDEM: Nivel[] = ['pequeno', 'medio', 'completo'];

export function nivelMinimo(porte: Porte | null): Nivel {
  if (porte === 'grande') return 'completo';
  if (porte === 'medio') return 'medio';
  return 'pequeno';
}

/** Níveis que podem ser escolhidos: o mínimo do porte e os mais completos. */
export function niveisPermitidos(porte: Porte | null): Nivel[] {
  return ORDEM.slice(ORDEM.indexOf(nivelMinimo(porte)));
}

/** Entrada do nível pequeno: por alternativa, investimento, custeio anual e beneficiários. */
export interface AlternativaSimples {
  nome: string;
  investimento: number | null;
  catInvestimento: string;
  custeioAnual: number | null;
  catCusteio: string;
  beneficiarios: number | null;
}

/** O que fica gravado em avaliacoes_economicas.entradas. */
export interface EntradasAvaliacao {
  nivel: Nivel;
  /** Só no nível pequeno: os campos simples (o caso é montado a partir deles). */
  simples?: AlternativaSimples[];
  caso: Caso;
}

export function casoVazio(anoBase: number): Caso {
  return {
    param_proj: { ano_base: anoBase, horizonte: 10, enfoque: 'Custo-benefício', taxa_priv: 0.12 },
    proj: { problema: '', arvore: { efeitos: [], causas: [] } },
    pop: { unidade: '', ref: null, afetada: null, objetivo: null },
    diag: { unidade: '', usuarios_base: null, ano_usuarios: null, cresc: null, coef: null, oferta_otim: null, capacidade: null },
    otimizacao: '',
    alts: ALTS.map(() => ({})),
    custos: [],
    beneficios: [],
    edu: {},
    rod: { tmda: [null, null, null], voc0: [null, null, null], voc1: [null, null, null], oc: [null, null, null], v1: [null, null, null, null] },
    riscos: {},
    emissoes: {},
    expost: [],
    justificativas: {},
  };
}

/** Completa um caso salvo ou parcial com os campos que faltarem (sem apagar justificativas). */
export function completarCaso(c: Partial<Caso> | null | undefined, anoBase: number): Caso {
  const v = casoVazio(anoBase);
  const x = (c ?? {}) as Partial<Caso>;
  const alts = [...(x.alts ?? [])];
  while (alts.length < 4) alts.push({});
  const rod = { ...v.rod, ...(x.rod ?? {}) };
  for (const k of ['tmda', 'voc0', 'voc1', 'oc'] as const) if (!Array.isArray(rod[k])) rod[k] = [null, null, null];
  if (!Array.isArray(rod.v1)) rod.v1 = [null, null, null, null];
  return {
    ...v,
    ...x,
    param_proj: { ...v.param_proj, ...(x.param_proj ?? {}) },
    proj: { ...v.proj, ...(x.proj ?? {}), arvore: x.proj?.arvore ?? v.proj.arvore },
    pop: { ...v.pop, ...(x.pop ?? {}) },
    diag: { ...v.diag, ...(x.diag ?? {}) },
    alts: alts.slice(0, 4),
    custos: x.custos ?? [],
    beneficios: x.beneficios ?? [],
    edu: x.edu ?? {},
    rod,
    riscos: x.riscos ?? {},
    emissoes: x.emissoes ?? {},
    expost: x.expost ?? [],
    justificativas: x.justificativas ?? {},
  };
}

/**
 * Nível pequeno: monta o caso do motor a partir dos campos simples.
 * Investimento no ano base; custeio em todos os anos seguintes do horizonte; enfoque custo-eficiência.
 */
export function casoDoNivelPequeno(simples: AlternativaSimples[], base: Caso): Caso {
  const ano = Number(base.param_proj.ano_base) || new Date().getFullYear();
  const H = Number(base.param_proj.horizonte) || 10;
  const custos: ItemCusto[] = [];
  const alts: AlternativaCaso[] = ALTS.map((a, i) => {
    const s = simples[i];
    if (!s || !s.nome.trim()) return {};
    if (s.investimento) {
      custos.push({ alt: a, item: 'Investimento', tipo: 'Investimento', cat: s.catInvestimento, valor: s.investimento, ini: ano });
    }
    if (s.custeioAnual) {
      custos.push({
        alt: a,
        item: 'Custeio anual',
        tipo: 'Operação e manutenção',
        cat: s.catCusteio,
        valor: s.custeioAnual,
        ini: ano + 1,
        fim: ano + H,
      });
    }
    return { nome: s.nome.trim(), benef: s.beneficiarios ?? null, viavel: 'Sim' };
  });
  return { ...base, param_proj: { ...base.param_proj, enfoque: 'Custo-eficiência' }, alts, custos, beneficios: [] };
}

/** Caso efetivamente calculado conforme o nível. */
export function casoParaCalculo(e: EntradasAvaliacao): Caso {
  if (e.nivel === 'pequeno') return casoDoNivelPequeno(e.simples ?? [], e.caso);
  if (e.nivel === 'medio') {
    return { ...e.caso, param_proj: { ...e.caso.param_proj, enfoque: 'Custo-eficiência' }, beneficios: [] };
  }
  return e.caso;
}

/** Resumo por alternativa gravado em avaliacoes_economicas.resultados. */
export interface ResumoAlternativa {
  alt: string;
  nome: string;
  vac: number;
  cae: number;
  beneficiarios: number;
  cae_por_beneficiario: number | null;
  vpl: number;
  tir: number | null;
  bc: number | null;
  ivan: number | null;
  vp_beneficios: number;
  vp_residual_beneficios: number;
  peso_residual: number | null;
  vpl_privado: number;
  matriz: string;
  ranking: number | null;
  fluxo_social_liquido: number[];
}

export interface ResumoResultados {
  nivel: Nivel;
  ano_base: number;
  horizonte: number;
  recomendada: string | null;
  semaforo_alertas: SemaforoAlertas | null;
  alternativas: ResumoAlternativa[];
}

export function resumirResultados(nivel: Nivel, R: ResultadoMotor): ResumoResultados {
  return {
    nivel,
    ano_base: R.base,
    horizonte: R.H,
    recomendada: R.rec?.a ?? null,
    semaforo_alertas: nivel === 'completo' ? R.sem : null,
    alternativas: R.alts
      .filter((o) => o.act)
      .map((o) => ({
        alt: o.a,
        nome: o.nome,
        vac: o.vac,
        cae: o.cae,
        beneficiarios: o.nb,
        cae_por_beneficiario: o.caeb,
        vpl: o.vpl,
        tir: o.tir,
        bc: o.bc,
        ivan: o.ivan,
        vp_beneficios: o.vpbt,
        vp_residual_beneficios: o.vpvr,
        peso_residual: o.pvr,
        vpl_privado: o.vplp,
        matriz: o.quad,
        ranking: o.rank ?? null,
        fluxo_social_liquido: o.net,
      })),
  };
}

/** Alertas que valem para o teto: só os do nível completo. */
export function alertasDoNivel(nivel: Nivel, R: ResultadoMotor): Alerta[] {
  return nivel === 'completo' ? R.alerts : [];
}
