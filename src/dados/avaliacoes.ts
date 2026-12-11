import type { EntradasAvaliacao, ResumoResultados } from '../motor/niveis';
import type { Alerta, ParametrosMotor } from '../motor/tipos';
import { cliente, verificar } from './cliente';

/** Linha de avaliacoes_economicas (imutável: cada cálculo salvo é uma linha nova). */
export interface AvaliacaoEconomica {
  id: string;
  projeto_id: string;
  versao_id: string | null;
  entradas: EntradasAvaliacao;
  resultados: ResumoResultados;
  alertas: Alerta[];
  parametros_usados: ParametrosMotor & { vigencia_consultada_em?: string };
  calculado_por: string;
  calculado_em: string;
}

export async function listarAvaliacoes(projetoId: string): Promise<AvaliacaoEconomica[]> {
  return verificar(
    await cliente()
      .from('avaliacoes_economicas')
      .select('*')
      .eq('projeto_id', projetoId)
      .order('calculado_em', { ascending: false }),
  ) as AvaliacaoEconomica[];
}

interface NovaAvaliacao {
  projetoId: string;
  versaoId: string | null;
  entradas: EntradasAvaliacao;
  resultados: ResumoResultados;
  alertas: Alerta[];
  parametros: ParametrosMotor;
}

/** Grava o cálculo com as entradas, os resultados, os alertas e a cópia dos parâmetros usados. */
export async function salvarAvaliacao(a: NovaAvaliacao): Promise<AvaliacaoEconomica> {
  return verificar(
    await cliente()
      .from('avaliacoes_economicas')
      .insert({
        projeto_id: a.projetoId,
        versao_id: a.versaoId,
        entradas: a.entradas,
        resultados: a.resultados,
        alertas: a.alertas,
        parametros_usados: { ...a.parametros, vigencia_consultada_em: new Date().toISOString() },
      })
      .select('*')
      .single(),
  ) as AvaliacaoEconomica;
}
