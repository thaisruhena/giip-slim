// Análises derivadas do motor: sensibilidade, valores críticos e teto da nota Econômica.
// Definições da Etapa 3 (docs/especificacao.md): sensibilidade com benefícios −15% e −30%,
// custos +15% e +30% e taxa de desconto de 6% e 12%; valores críticos = queda dos benefícios
// e alta dos custos que zeram o VPL, e a taxa que zera o VPL (a TIR).

import { calc } from './motor';
import type { Alerta, Caso, ParametrosMotor, ResultadoAlternativa } from './tipos';

export interface CenarioSensibilidade {
  rotulo: string;
  vpl: number | null;
}

/**
 * VPL da alternativa com os benefícios e os custos multiplicados por um fator.
 * O VPL é linear nesses dois blocos: VPL = VP dos benefícios (com o residual) − VAC + carbono.
 * Os custos incluem investimento, reposição, operação e o valor residual dos ativos (VAC líquido).
 */
export function vplAjustado(o: ResultadoAlternativa, fatorBeneficios = 1, fatorCustos = 1): number {
  return o.vpbt * fatorBeneficios - o.vac * fatorCustos + o.vcarb;
}

export function sensibilidade(c: Caso, par: ParametrosMotor, alt: string): CenarioSensibilidade[] {
  const base = calc(c, par).alts.find((x) => x.a === alt);
  if (!base?.act) return [];
  const comTaxa = (tsd: number) => calc(c, { ...par, tsd }).alts.find((x) => x.a === alt)?.vpl ?? null;
  return [
    { rotulo: 'Cenário base', vpl: base.vpl },
    { rotulo: 'Benefícios −15%', vpl: vplAjustado(base, 0.85) },
    { rotulo: 'Benefícios −30%', vpl: vplAjustado(base, 0.7) },
    { rotulo: 'Custos +15%', vpl: vplAjustado(base, 1, 1.15) },
    { rotulo: 'Custos +30%', vpl: vplAjustado(base, 1, 1.3) },
    { rotulo: 'Taxa de desconto 6%', vpl: comTaxa(0.06) },
    { rotulo: 'Taxa de desconto 12%', vpl: comTaxa(0.12) },
  ];
}

export interface ValoresCriticos {
  /** Queda dos benefícios (fração) que zera o VPL. */
  quedaBeneficios: number | null;
  /** Alta dos custos (fração) que zera o VPL. */
  altaCustos: number | null;
  /** Taxa de desconto que zera o VPL (a TIR social). */
  taxaCritica: number | null;
}

export function valoresCriticos(o: ResultadoAlternativa): ValoresCriticos {
  return {
    quedaBeneficios: o.vpbt > 0 ? o.vpl / o.vpbt : null,
    altaCustos: o.vac > 0 ? o.vpl / o.vac : null,
    taxaCritica: o.tir,
  };
}

/**
 * Teto sugerido para a nota Econômica (especificação, "Ligação com a nota"):
 * alerta crítico em aberto → no máximo 1; mais de dois de atenção → no máximo 2; senão, sem teto (3).
 * Alerta com justificativa não conta como aberto.
 */
export function tetoNotaEconomica(alertas: Pick<Alerta, 'st'>[]): 1 | 2 | 3 {
  if (alertas.some((a) => a.st === 'CRÍTICO')) return 1;
  if (alertas.filter((a) => a.st === 'ATENÇÃO').length > 2) return 2;
  return 3;
}

export function motivoTeto(alertas: Pick<Alerta, 'st' | 'txt'>[]): string {
  const criticos = alertas.filter((a) => a.st === 'CRÍTICO');
  if (criticos.length) return `Alerta crítico em aberto: ${criticos.map((a) => a.txt).join('; ')}.`;
  const atencao = alertas.filter((a) => a.st === 'ATENÇÃO');
  if (atencao.length > 2) return `${atencao.length} alertas de atenção em aberto.`;
  return 'Sem restrição pelos alertas do motor.';
}
