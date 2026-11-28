// Nota ponderada de 0 a 100 (especificação, seção "Nota ponderada").
// (pE·E + pEc·Ec + pF·F + pG·G) / 3 × 100, com os pesos vigentes em parametros.

import type { Dimensao, Notas, Semaforo } from './semaforo';

export type Pesos = Record<Dimensao, number>;

export const PESOS_PADRAO: Pesos = {
  estrategica: 0.3,
  economica: 0.3,
  financeira: 0.25,
  gerencial: 0.15,
};

export function calcularNotaPonderada(notas: Notas, pesos: Pesos = PESOS_PADRAO): number {
  const soma =
    pesos.estrategica * notas.estrategica +
    pesos.economica * notas.economica +
    pesos.financeira * notas.financeira +
    pesos.gerencial * notas.gerencial;
  return Math.round((soma / 3) * 100 * 100) / 100; // duas casas, como numeric(5,2) no banco
}

/** A nota ponderada só ordena projetos que passaram no mínimo (não vermelhos). */
export function notaPonderadaParaOrdenar(nota: number | null, semaforo: Semaforo | null): number | null {
  if (nota === null || semaforo === null || semaforo === 'vermelho') return null;
  return nota;
}

/** Lê os pesos do parâmetro pesos_dimensoes; usa o padrão se faltar algo. */
export function pesosDosParametros(valor: unknown): Pesos {
  if (!valor || typeof valor !== 'object') return { ...PESOS_PADRAO };
  const v = valor as Record<string, unknown>;
  const ler = (d: Dimensao) => {
    const n = Number(v[d]);
    return Number.isFinite(n) && n >= 0 ? n : PESOS_PADRAO[d];
  };
  return {
    estrategica: ler('estrategica'),
    economica: ler('economica'),
    financeira: ler('financeira'),
    gerencial: ler('gerencial'),
  };
}
