import { pesosDosParametros, type Pesos } from '../dominio/notaPonderada';
import { cortesDosParametros, type CortesPorte } from '../dominio/porte';
import { cliente, verificar } from './cliente';

export interface ParametrosVigentes {
  brutos: Record<string, unknown>;
  cortes: CortesPorte;
  pesos: Pesos;
  orgaos: string[];
  fontes: string[];
  eixos: string[];
  regioes: string[];
}

function listaDeTextos(valor: unknown): string[] {
  return Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string' && v.trim() !== '') : [];
}

export async function carregarParametrosVigentes(): Promise<ParametrosVigentes> {
  const linhas = verificar(
    await cliente().from('parametros_vigentes').select('chave, valor'),
  ) as { chave: string; valor: unknown }[];
  const brutos = Object.fromEntries(linhas.map((l) => [l.chave, l.valor]));
  return {
    brutos,
    cortes: cortesDosParametros(brutos),
    pesos: pesosDosParametros(brutos.pesos_dimensoes),
    orgaos: listaDeTextos(brutos.orgaos),
    fontes: listaDeTextos(brutos.fontes_recurso),
    eixos: listaDeTextos(brutos.eixos),
    regioes: listaDeTextos(brutos.regioes_funcionais),
  };
}
