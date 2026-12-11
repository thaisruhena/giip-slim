// Dados do Painel, da Carteira, da importação e das exportações gerais.

import type { ConteudoVersaoPerfil } from '../dominio/fichaPerfil';
import type { ProjetoImportado } from '../dominio/importacao';
import type { ParecerPainel } from '../dominio/painel';
import type { ResumoResultados } from '../motor/niveis';
import { cliente, verificar } from './cliente';
import type { Condicao, Evento, Projeto } from './projetos';
import { listarProjetos } from './projetos';

export interface VersaoLeve {
  projeto_id: string;
  fase: 'perfil' | 'proposta';
  numero: number;
  conteudo: ConteudoVersaoPerfil & Record<string, unknown>;
}

export interface DadosPainel {
  projetos: Omit<Projeto, 'rascunho_perfil' | 'rascunho_proposta'>[];
  pareceres: (ParecerPainel & { nota_ponderada: number | null })[];
  condicoes: Condicao[];
  eventos: Evento[];
  /** Última versão de cada fase por projeto (ficha e proposta). */
  versoes: VersaoLeve[];
  /** Último cálculo de cada projeto (só os resultados). */
  avaliacoes: { projeto_id: string; resultados: ResumoResultados; calculado_em: string }[];
}

function ultimaPorChave<T>(lista: T[], chave: (x: T) => string): T[] {
  const m = new Map<string, T>();
  for (const x of lista) if (!m.has(chave(x))) m.set(chave(x), x);
  return [...m.values()];
}

export async function carregarDadosPainel(): Promise<DadosPainel> {
  const c = cliente();
  const [projetos, pareceres, condicoes, eventos, versoes, avaliacoes] = await Promise.all([
    listarProjetos(),
    c.from('pareceres').select('id, projeto_id, versao_id, portao, tipo, semaforo, autor, criado_em, nota_estrategica, nota_economica, nota_financeira, nota_gerencial, nota_ponderada'),
    c.from('condicoes').select('*'),
    c.from('eventos').select('*').order('criado_em'),
    c.from('versoes').select('projeto_id, fase, numero, conteudo').order('numero', { ascending: false }),
    c.from('avaliacoes_economicas').select('projeto_id, resultados, calculado_em').order('calculado_em', { ascending: false }),
  ]);
  return {
    projetos,
    pareceres: verificar(pareceres) as DadosPainel['pareceres'],
    condicoes: verificar(condicoes) as Condicao[],
    eventos: verificar(eventos) as Evento[],
    versoes: ultimaPorChave(verificar(versoes) as VersaoLeve[], (v) => `${v.projeto_id}:${v.fase}`),
    avaliacoes: ultimaPorChave(verificar(avaliacoes) as DadosPainel['avaliacoes'], (a) => a.projeto_id),
  };
}

/** Ajuste manual de posição na carteira: evento tipo 'outro', de 'prioridade', para a posição. */
export async function registrarAjusteCarteira(projetoId: string, posicao: number, justificativa: string): Promise<void> {
  verificar(
    await cliente()
      .from('eventos')
      .insert({ projeto_id: projetoId, tipo: 'outro', de: 'prioridade', para: String(posicao), motivo: justificativa.trim() }),
  );
}

/** Códigos de origem já cadastrados (minúsculos), para a prévia da importação. */
export async function codigosDeOrigemExistentes(): Promise<Set<string>> {
  const linhas = verificar(await cliente().from('projetos').select('codigo_origem').not('codigo_origem', 'is', null)) as {
    codigo_origem: string;
  }[];
  return new Set(linhas.map((l) => l.codigo_origem.trim().toLowerCase()));
}

/** Importa os projetos de uma vez (função do banco: ou entram todos, ou nenhum). */
export async function importarProjetos(projetos: ProjetoImportado[]): Promise<number> {
  return Number(verificar(await cliente().rpc('importar_projetos_retroativos', { p_lista: projetos })));
}

// ---------------------------------------------------------------- Exportações gerais

const TABELAS_BACKUP = ['equipe', 'parametros', 'projetos', 'versoes', 'avaliacoes_economicas', 'pareceres', 'condicoes', 'eventos', 'anexos'] as const;

/** Todas as tabelas (o que a RLS deixa ler). Os arquivos anexados ficam no Storage e não entram. */
export async function carregarBackupGeral(): Promise<Record<string, unknown[]>> {
  const c = cliente();
  const respostas = await Promise.all(TABELAS_BACKUP.map((t) => c.from(t).select('*')));
  return Object.fromEntries(TABELAS_BACKUP.map((t, i) => [t, verificar(respostas[i]!) as unknown[]]));
}

/** Tabelas para o Power BI: projetos, pareceres, condições e eventos. */
export async function carregarTabelasPowerBI(): Promise<Record<'projetos' | 'pareceres' | 'condicoes' | 'eventos', Record<string, unknown>[]>> {
  const c = cliente();
  const [projetos, pareceres, condicoes, eventos] = await Promise.all([
    c.from('projetos').select(
      'id, nome, orgao, eixo, regioes_funcionais, municipios, origem_recurso, codigo_origem, valor_estimado, porte, status, semaforo_atual, nota_ponderada_atual, custeio_anual_estimado, potencial_ppp, teste_retroativo, criado_por, criado_em, atualizado_em',
    ),
    c.from('pareceres').select(
      'id, projeto_id, versao_id, portao, tipo, preliminar_fin_ger, nota_estrategica, nota_economica, nota_financeira, nota_gerencial, semaforo, nota_ponderada, teto_economica, autor, criado_em',
    ),
    c.from('condicoes').select('id, parecer_id, projeto_id, descricao, dimensao, prazo, responsavel, situacao, evidencia, criado_por, criado_em, atualizado_em'),
    c.from('eventos').select('id, projeto_id, tipo, de, para, motivo, autor, criado_em'),
  ]);
  return {
    projetos: verificar(projetos) as Record<string, unknown>[],
    pareceres: verificar(pareceres) as Record<string, unknown>[],
    condicoes: verificar(condicoes) as Record<string, unknown>[],
    eventos: verificar(eventos) as Record<string, unknown>[],
  };
}
