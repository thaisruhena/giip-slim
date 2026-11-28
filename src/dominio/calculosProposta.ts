// Cálculos automáticos da proposta madura (especificação, "Cálculos automáticos da proposta").

import { ITENS_ESTUDOS, type ItemEstudo } from './fichaPerfil';
import type { Proposta } from './proposta';

export const LIMITE_DIFERENCA_CRONOGRAMA = 0.05;

const soma = (valores: (number | null)[]) => valores.reduce<number>((t, v) => t + (v ?? 0), 0);

export interface ConferenciaCronograma {
  soma: number;
  /** |soma − custo| / custo; null sem custo total. */
  diferenca: number | null;
  aviso: boolean;
}

/** Soma do cronograma por ano contra o custo total. Diferença acima de 5% gera aviso. */
export function conferirCronograma(p: Proposta): ConferenciaCronograma {
  const total = soma(p.financeira.cronograma.map((c) => c.valor));
  const custo = p.financeira.custoTotal;
  if (custo === null || custo <= 0) return { soma: total, diferenca: null, aviso: false };
  const diferenca = Math.abs(total - custo) / custo;
  return { soma: total, diferenca, aviso: diferenca > LIMITE_DIFERENCA_CRONOGRAMA };
}

/** Cobertura por fontes garantidas, em fração do custo total. */
export function coberturaGarantida(p: Proposta): number | null {
  const custo = p.financeira.custoTotal;
  if (custo === null || custo <= 0) return null;
  return soma(p.financeira.fontes.filter((f) => f.situacao === 'garantida').map((f) => f.valor)) / custo;
}

/** Custeio total de cada ano (1 a 10) somando as naturezas. */
export function custeioPorAno(p: Proposta, anos = 10): number[] {
  return Array.from({ length: anos }, (_, i) => soma(p.financeira.custeio.linhas.map((l) => l.valores[i] ?? null)));
}

/** Custeio anual médio dos anos preenchidos (usado como "custeio anual após a entrega"). */
export function custeioAnualMedio(p: Proposta): number | null {
  const preenchidos = Array.from({ length: 10 }, (_, i) =>
    p.financeira.custeio.linhas.some((l) => l.valores[i] !== null && l.valores[i] !== undefined),
  );
  const porAno = custeioPorAno(p);
  const anos = porAno.filter((_, i) => preenchidos[i]);
  if (anos.length === 0) return null;
  return soma(anos) / anos.length;
}

/** Custeio anual (médio) como fração do investimento. */
export function custeioSobreInvestimento(p: Proposta): number | null {
  const custo = p.financeira.custoTotal;
  const custeio = custeioAnualMedio(p);
  if (custo === null || custo <= 0 || custeio === null) return null;
  return custeio / custo;
}

/**
 * Maturidade: fração dos itens do checklist do campo 12 concluídos e com anexo.
 * Itens "não se aplica" ficam fora da conta. null se nenhum item se aplica.
 */
export function maturidade(p: Proposta, itensComAnexo: ReadonlySet<ItemEstudo>): number | null {
  const aplicaveis = ITENS_ESTUDOS.filter((i) => p.gerencial.estudos[i] !== 'nao_se_aplica');
  if (aplicaveis.length === 0) return null;
  const maduros = aplicaveis.filter((i) => p.gerencial.estudos[i] === 'concluido' && itensComAnexo.has(i));
  return maduros.length / aplicaveis.length;
}
