import type { ConteudoVersaoPerfil, FichaPerfil, IdentificacaoProjeto } from '../dominio/fichaPerfil';
import type { CondicaoNova, SituacaoCondicao } from '../dominio/condicoes';
import type { Pesos } from '../dominio/notaPonderada';
import type { Porte } from '../dominio/porte';
import type { Dimensao, Nota, Notas, Semaforo } from '../dominio/semaforo';
import type { Proposta } from '../dominio/proposta';
import type { Status } from '../dominio/status';
import { cliente, ErroOperacao, verificar } from './cliente';

// ---------- Tipos das linhas do banco ----------

export interface Projeto {
  id: string;
  nome: string;
  orgao: string;
  eixo: string | null;
  regioes_funcionais: string[];
  municipios: string[];
  origem_recurso: string[];
  codigo_origem: string | null;
  valor_estimado: number | null;
  porte: Porte | null;
  status: Status;
  semaforo_atual: Semaforo | null;
  nota_ponderada_atual: number | null;
  custeio_anual_estimado: number | null;
  potencial_ppp: boolean | null;
  teste_retroativo: boolean;
  rascunho_perfil: unknown;
  rascunho_proposta: unknown;
  criado_por: string;
  criado_em: string;
  atualizado_em: string;
}

export interface Versao {
  id: string;
  projeto_id: string;
  fase: 'perfil' | 'proposta';
  numero: number;
  /** Ficha (fase 'perfil') ou proposta (fase 'proposta'), congelada no envio. */
  conteudo: ConteudoVersaoPerfil & Record<string, unknown>;
  enviada_por: string;
  enviada_em: string;
}

export interface Parecer {
  id: string;
  projeto_id: string;
  versao_id: string;
  portao: 1 | 2;
  tipo: 'analista' | 'revisor' | 'consenso';
  preliminar_fin_ger: boolean;
  nota_estrategica: Nota;
  nota_economica: Nota;
  nota_financeira: Nota;
  nota_gerencial: Nota;
  just_estrategica: string;
  just_economica: string;
  just_financeira: string;
  just_gerencial: string;
  semaforo: Semaforo;
  nota_ponderada: number | null;
  pesos_usados: Pesos | null;
  pdf_caminho: string | null;
  teto_economica: number | null;
  just_acima_teto: string | null;
  autor: string;
  criado_em: string;
}

export interface Condicao {
  id: string;
  parecer_id: string;
  projeto_id: string;
  descricao: string;
  dimensao: Dimensao;
  prazo: string;
  responsavel: string;
  situacao: SituacaoCondicao;
  evidencia: string | null;
  criado_por: string;
  criado_em: string;
  atualizado_por: string | null;
  atualizado_em: string | null;
}

export interface Evento {
  id: number;
  projeto_id: string;
  tipo: string;
  de: string | null;
  para: string | null;
  motivo: string | null;
  autor: string;
  criado_em: string;
}

// O Postgres devolve numeric como texto em alguns casos; converte para número.
function numeroOuNulo(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function normalizarProjeto(p: Projeto): Projeto {
  return {
    ...p,
    valor_estimado: numeroOuNulo(p.valor_estimado),
    nota_ponderada_atual: numeroOuNulo(p.nota_ponderada_atual),
    custeio_anual_estimado: numeroOuNulo(p.custeio_anual_estimado),
  };
}

// ---------- Projetos ----------

const COLUNAS_LISTA =
  'id, nome, orgao, eixo, regioes_funcionais, municipios, origem_recurso, codigo_origem, valor_estimado, porte, status, semaforo_atual, nota_ponderada_atual, custeio_anual_estimado, potencial_ppp, teste_retroativo, criado_por, criado_em, atualizado_em';

export type ProjetoResumo = Omit<Projeto, 'rascunho_perfil' | 'rascunho_proposta'>;

export async function listarProjetos(): Promise<ProjetoResumo[]> {
  const linhas = verificar(await cliente().from('projetos').select(COLUNAS_LISTA).order('atualizado_em', { ascending: false }));
  return (linhas as unknown as Projeto[]).map(normalizarProjeto);
}

/** Data da última mudança de status de cada projeto (para "dias na etapa"). */
export async function ultimaMudancaDeStatus(): Promise<Map<string, string>> {
  const linhas = verificar(
    await cliente()
      .from('eventos')
      .select('projeto_id, criado_em')
      .eq('tipo', 'status')
      .order('criado_em', { ascending: false }),
  ) as { projeto_id: string; criado_em: string }[];
  const mapa = new Map<string, string>();
  for (const l of linhas) if (!mapa.has(l.projeto_id)) mapa.set(l.projeto_id, l.criado_em);
  return mapa;
}

export async function obterProjeto(id: string): Promise<Projeto> {
  const linha = verificar(await cliente().from('projetos').select('*').eq('id', id).maybeSingle());
  if (!linha) throw new ErroOperacao('Projeto não encontrado.');
  return normalizarProjeto(linha as Projeto);
}

export async function criarProjeto(nome: string, orgao: string): Promise<string> {
  const linha = verificar(
    await cliente().from('projetos').insert({ nome: nome.trim(), orgao }).select('id').single(),
  ) as { id: string };
  return linha.id;
}

/** Salva a identificação (colunas) e o rascunho da ficha. Não muda status nem valor oficial. */
export async function salvarRascunhoFicha(id: string, ident: IdentificacaoProjeto, ficha: FichaPerfil): Promise<void> {
  verificar(
    await cliente()
      .from('projetos')
      .update({
        nome: ident.nome.trim(),
        orgao: ident.orgao,
        eixo: ident.eixo.trim() || null,
        regioes_funcionais: ident.regioesFuncionais,
        municipios: ident.municipios,
        origem_recurso: ident.origemRecurso,
        codigo_origem: ident.codigoOrigem.trim() || null,
        rascunho_perfil: ficha,
      })
      .eq('id', id),
  );
}

/** Envia a ficha ao Portão 1: congela a versão, atualiza valor e porte e muda o status (função do banco). */
export async function enviarFichaPerfil(id: string, conteudo: ConteudoVersaoPerfil): Promise<number> {
  const numero = verificar(
    await cliente().rpc('enviar_ficha_perfil', {
      p_projeto: id,
      p_conteudo: conteudo,
      p_valor: conteudo.campos.custo.valor,
      p_custeio: conteudo.campos.custeio.valorAnual,
      p_ppp: conteudo.campos.ppp.potencial,
    }),
  );
  return Number(numero);
}

export async function mudarStatus(id: string, para: Status, motivo: string | null): Promise<void> {
  verificar(await cliente().rpc('mudar_status', { p_projeto: id, p_para: para, p_motivo: motivo?.trim() || null }));
}

// ---------- Versões, pareceres, condições e eventos ----------

export async function listarVersoes(projetoId: string): Promise<Versao[]> {
  return verificar(
    await cliente().from('versoes').select('*').eq('projeto_id', projetoId).order('enviada_em', { ascending: false }),
  ) as Versao[];
}

export async function listarPareceres(projetoId: string): Promise<Parecer[]> {
  const linhas = verificar(
    await cliente().from('pareceres').select('*').eq('projeto_id', projetoId).order('criado_em', { ascending: false }),
  ) as Parecer[];
  return linhas.map((p) => ({ ...p, nota_ponderada: numeroOuNulo(p.nota_ponderada) }));
}

export async function listarCondicoes(projetoId: string): Promise<Condicao[]> {
  return verificar(
    await cliente().from('condicoes').select('*').eq('projeto_id', projetoId).order('prazo', { ascending: true }),
  ) as Condicao[];
}

export async function listarEventos(projetoId: string): Promise<Evento[]> {
  return verificar(
    await cliente().from('eventos').select('*').eq('projeto_id', projetoId).order('criado_em', { ascending: false }),
  ) as Evento[];
}

export interface DadosParecer {
  notas: Notas;
  justificativas: Record<Dimensao, string>;
  notaPonderada: number;
  pesos: Pesos;
  condicoes: CondicaoNova[];
  /** Teto sugerido pelo motor para a nota Econômica (só com análise completa salva). */
  teto?: number | null;
  /** Obrigatória quando a nota Econômica passa do teto. */
  justAcimaTeto?: string;
}

export async function registrarParecerPortao1(projetoId: string, dados: DadosParecer): Promise<string> {
  const id = verificar(
    await cliente().rpc('registrar_parecer_portao1', {
      p_projeto: projetoId,
      p_notas: dados.notas,
      p_justificativas: dados.justificativas,
      p_nota_ponderada: dados.notaPonderada,
      p_pesos: dados.pesos,
      p_condicoes: dados.condicoes.map((c) => ({
        descricao: c.descricao.trim(),
        dimensao: c.dimensao,
        prazo: c.prazo,
        responsavel: c.responsavel.trim(),
      })),
      p_teto: dados.teto ?? null,
      p_just_acima_teto: dados.justAcimaTeto?.trim() || null,
    }),
  );
  return String(id);
}

export async function cumprirCondicao(condicaoId: string, evidencia: string): Promise<void> {
  verificar(await cliente().rpc('cumprir_condicao', { p_condicao: condicaoId, p_evidencia: evidencia.trim() }));
}

// ---------- Portão 2 ----------

/** Salva o rascunho da proposta madura. Não muda status nem valor oficial. */
export async function salvarRascunhoProposta(id: string, proposta: Proposta): Promise<void> {
  verificar(await cliente().from('projetos').update({ rascunho_proposta: proposta }).eq('id', id));
}

/** Envia a proposta ao Portão 2: congela a versão, atualiza o valor (e o porte) e muda o status. */
export async function enviarProposta(id: string, proposta: Proposta, custeioAnual: number | null): Promise<number> {
  const numero = verificar(
    await cliente().rpc('enviar_proposta', {
      p_projeto: id,
      p_conteudo: proposta,
      p_valor: proposta.financeira.custoTotal,
      p_custeio: custeioAnual,
    }),
  );
  return Number(numero);
}

export async function registrarParecerPortao2(
  projetoId: string,
  tipo: 'analista' | 'revisor' | 'consenso',
  dados: DadosParecer,
): Promise<string> {
  const id = verificar(
    await cliente().rpc('registrar_parecer_portao2', {
      p_projeto: projetoId,
      p_tipo: tipo,
      p_notas: dados.notas,
      p_justificativas: dados.justificativas,
      p_nota_ponderada: dados.notaPonderada,
      p_pesos: dados.pesos,
      p_condicoes: dados.condicoes.map((c) => ({
        descricao: c.descricao.trim(),
        dimensao: c.dimensao,
        prazo: c.prazo,
        responsavel: c.responsavel.trim(),
      })),
      p_teto: dados.teto ?? null,
      p_just_acima_teto: dados.justAcimaTeto?.trim() || null,
    }),
  );
  return String(id);
}

/** Segue para Revisão independente (grande) ou Aguardando CGIP, conferido pelo banco. */
export async function avancarPortao2(projetoId: string, motivo: string | null): Promise<Status> {
  return verificar(
    await cliente().rpc('avancar_portao2', { p_projeto: projetoId, p_motivo: motivo?.trim() || null }),
  ) as Status;
}

/** Dimensões divergentes entre analista e revisor (null enquanto não houver os dois pareceres). */
export async function divergenciaPortao2(versaoId: string): Promise<Dimensao[] | null> {
  return verificar(await cliente().rpc('divergencia_portao2', { p_versao: versaoId })) as Dimensao[] | null;
}

/** O usuário logado é o autor do parecer do analista desta versão? */
export async function souAutorAnalistaPortao2(versaoId: string): Promise<boolean> {
  return Boolean(verificar(await cliente().rpc('eh_autor_analista_p2', { p_versao: versaoId })));
}
