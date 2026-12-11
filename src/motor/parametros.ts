// Parâmetros do motor a partir de parametros_vigentes, no formato PAR0 da referência.

import type { ParametrosMotor } from './tipos';

/** Valores do PAR0 da referência, usados só quando um parâmetro está ausente no banco. */
export const PAR0: ParametrosMotor = {
  tsd: 0.085,
  sm: 1621,
  fcmoMaior: 0.78836,
  fcmoMenor: 0.76235,
  fcp: 0.935,
  fcgp: 1.33,
  umbral: 6,
  f1: 0.057,
  f3: 0.114,
  psc: [
    [2020, 139.9],
    [2025, 159.09],
    [2030, 180.14],
    [2050, 304.57],
  ],
  categorias: {},
};

const numero = (v: unknown, padrao: number) => {
  const n = Number(v);
  return v !== null && v !== undefined && v !== '' && Number.isFinite(n) ? n : padrao;
};

/** Mapeia as chaves de parametros_vigentes para o formato PAR0. */
export function parametrosDoMotor(brutos: Record<string, unknown>): ParametrosMotor {
  const faixas = (brutos.tir_faixas ?? {}) as Record<string, unknown>;
  const psc = Array.isArray(brutos.preco_social_carbono)
    ? (brutos.preco_social_carbono as unknown[])
        .filter((p): p is [number, number] => Array.isArray(p) && p.length === 2)
        .map(([a, b]) => [Number(a), Number(b)] as [number, number])
    : PAR0.psc;
  const categorias =
    brutos.fatores_conversao_categorias && typeof brutos.fatores_conversao_categorias === 'object'
      ? Object.fromEntries(
          Object.entries(brutos.fatores_conversao_categorias as Record<string, unknown>).map(([k, v]) => [k, Number(v)]),
        )
      : {};
  return {
    tsd: numero(brutos.taxa_social_desconto, PAR0.tsd),
    sm: numero(brutos.salario_minimo, PAR0.sm),
    fcmoMaior: numero(brutos.fc_mo_maior_qualificacao_sul, PAR0.fcmoMaior),
    fcmoMenor: numero(brutos.fc_mo_menor_qualificacao_sul, PAR0.fcmoMenor),
    fcp: numero(brutos.fc_padrao, PAR0.fcp),
    fcgp: numero(brutos.fc_gasto_publico, PAR0.fcgp),
    umbral: numero(brutos.umbral_risco_desastre, PAR0.umbral),
    f1: numero(faixas.inviavel_abaixo, PAR0.f1),
    f3: numero(faixas.viavel_acima, PAR0.f3),
    psc: psc.length ? psc : PAR0.psc,
    categorias,
  };
}

/** Categorias de custo disponíveis (nomes dos fatores de conversão). */
export function categoriasDeCusto(par: ParametrosMotor): string[] {
  return Object.keys(par.categorias);
}
