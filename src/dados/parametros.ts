import { pesosDosParametros, type Pesos } from '../dominio/notaPonderada';
import { cortesDosParametros, type CortesPorte } from '../dominio/porte';
import { cliente, ErroOperacao, verificar } from './cliente';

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

export interface LinhaParametro {
  id: number;
  chave: string;
  valor: unknown;
  inicio_vigencia: string;
  fonte: string | null;
  criado_por: string;
  criado_em: string;
}

/** Todas as vigências, da mais nova para a mais antiga. */
export async function listarHistoricoParametros(): Promise<LinhaParametro[]> {
  return verificar(
    await cliente()
      .from('parametros')
      .select('id, chave, valor, inicio_vigencia, fonte, criado_por, criado_em')
      .order('chave')
      .order('inicio_vigencia', { ascending: false }),
  ) as LinhaParametro[];
}

/** Cria uma nova vigência (parâmetros nunca são editados). */
export async function criarVigencia(chave: string, valor: unknown, inicio: string, fonte: string): Promise<void> {
  const resposta = await cliente()
    .from('parametros')
    .insert({ chave, valor, inicio_vigencia: inicio, fonte: fonte.trim() || null });
  if (resposta.error?.code === '23505') {
    throw new ErroOperacao('Já existe uma vigência deste parâmetro com início nessa data. Escolha outra data.');
  }
  verificar(resposta);
}
