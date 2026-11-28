// Porte do projeto pelo valor estimado (custo total de investimento, campo 8 da ficha).
// Mesma regra da função calcular_porte() do banco.

export type Porte = 'pequeno' | 'medio' | 'grande';

export interface CortesPorte {
  /** Até este valor (inclusive): pequeno. Padrão R$ 10 mi. */
  pequenoMedio: number;
  /** Até este valor (inclusive): médio. Acima: grande. Padrão R$ 100 mi. */
  medioGrande: number;
  /** Distância relativa ao corte que dispara o aviso de fronteira. Padrão 0,10. */
  fronteira: number;
}

export const CORTES_PADRAO: CortesPorte = {
  pequenoMedio: 10_000_000,
  medioGrande: 100_000_000,
  fronteira: 0.1,
};

export const NOME_PORTE: Record<Porte, string> = {
  pequeno: 'Pequeno',
  medio: 'Médio',
  grande: 'Grande',
};

export const SIGLA_PORTE: Record<Porte, string> = {
  pequeno: 'P',
  medio: 'M',
  grande: 'G',
};

export const PORTES: Porte[] = ['pequeno', 'medio', 'grande'];

export function calcularPorte(valor: number | null | undefined, cortes: CortesPorte = CORTES_PADRAO): Porte | null {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return null;
  if (valor <= cortes.pequenoMedio) return 'pequeno';
  if (valor <= cortes.medioGrande) return 'medio';
  return 'grande';
}

/**
 * Aviso "perto do limite de porte": |valor − corte| / corte < fronteira.
 * Devolve o corte mais próximo que dispara o aviso, ou null.
 */
export function corteProximo(valor: number | null | undefined, cortes: CortesPorte = CORTES_PADRAO): number | null {
  if (valor === null || valor === undefined || !Number.isFinite(valor) || valor <= 0) return null;
  const candidatos = [cortes.pequenoMedio, cortes.medioGrande]
    .filter((corte) => corte > 0 && Math.abs(valor - corte) / corte < cortes.fronteira)
    .sort((a, b) => Math.abs(valor - a) / a - Math.abs(valor - b) / b);
  return candidatos[0] ?? null;
}

/** Lê os cortes dos parâmetros vigentes, usando o padrão para o que faltar. */
export function cortesDosParametros(parametros: Record<string, unknown>): CortesPorte {
  const numero = (chave: string, padrao: number) => {
    const v = Number(parametros[chave]);
    return Number.isFinite(v) && v > 0 ? v : padrao;
  };
  return {
    pequenoMedio: numero('corte_pequeno_medio', CORTES_PADRAO.pequenoMedio),
    medioGrande: numero('corte_medio_grande', CORTES_PADRAO.medioGrande),
    fronteira: numero('aviso_fronteira_porte', CORTES_PADRAO.fronteira),
  };
}
