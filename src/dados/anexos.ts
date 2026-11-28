import type { ItemEstudo } from '../dominio/fichaPerfil';
import { cliente, ErroOperacao, verificar } from './cliente';

export const BUCKET = 'documentos';
export const TAMANHO_MAXIMO = 50 * 1024 * 1024; // 50 MB, igual ao limite do bucket

export type TipoAnexo = 'estudo' | 'licenca' | 'projeto_basico' | 'projeto_executivo' | 'parecer_pdf' | 'outro';

export const NOME_TIPO_ANEXO: Record<TipoAnexo, string> = {
  estudo: 'Estudo',
  licenca: 'Licença',
  projeto_basico: 'Projeto básico',
  projeto_executivo: 'Projeto executivo',
  parecer_pdf: 'Parecer (PDF)',
  outro: 'Outro',
};

/** Tipo de anexo sugerido para cada item do checklist do campo 12. */
export const TIPO_POR_ITEM: Record<ItemEstudo, TipoAnexo> = {
  estudo_viabilidade: 'estudo',
  projeto_basico: 'projeto_basico',
  projeto_executivo: 'projeto_executivo',
  licenca_ambiental: 'licenca',
  terreno: 'outro',
  outros: 'outro',
};

export interface Anexo {
  id: string;
  projeto_id: string;
  versao_id: string | null;
  tipo: TipoAnexo;
  item_checklist: ItemEstudo | null;
  nome: string;
  caminho: string;
  enviado_por: string;
  enviado_em: string;
}

export async function listarAnexos(projetoId: string): Promise<Anexo[]> {
  return verificar(
    await cliente().from('anexos').select('*').eq('projeto_id', projetoId).order('enviado_em', { ascending: false }),
  ) as Anexo[];
}

/** Nome de arquivo seguro para o caminho no armazenamento (sem acentos nem espaços). */
export function nomeSeguro(nome: string): string {
  const semAcento = nome.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const limpo = semAcento.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return limpo.slice(-120) || 'arquivo';
}

/** Caminho no bucket: <projeto_id>/<versao_id ou "geral">/<data>-<arquivo>. */
export function caminhoAnexo(projetoId: string, versaoId: string | null, nomeArquivo: string, agora = new Date()): string {
  const carimbo = agora.toISOString().replace(/[-:T]/g, '').slice(0, 14);
  return `${projetoId}/${versaoId ?? 'geral'}/${carimbo}-${nomeSeguro(nomeArquivo)}`;
}

interface NovoAnexo {
  projetoId: string;
  versaoId: string | null;
  tipo: TipoAnexo;
  itemChecklist: ItemEstudo | null;
  arquivo: Blob;
  nome: string;
}

/** Envia o arquivo ao bucket e registra em anexos. Arquivos enviados não são trocados nem apagados. */
export async function enviarAnexo(a: NovoAnexo): Promise<Anexo> {
  if (a.arquivo.size > TAMANHO_MAXIMO) throw new ErroOperacao('O arquivo passa de 50 MB. Reduza o tamanho e envie de novo.');
  const caminho = caminhoAnexo(a.projetoId, a.versaoId, a.nome);
  const envio = await cliente().storage.from(BUCKET).upload(caminho, a.arquivo, {
    upsert: false,
    contentType: a.arquivo.type || undefined,
  });
  if (envio.error) throw new ErroOperacao(`Não foi possível enviar o arquivo: ${envio.error.message}`);

  return verificar(
    await cliente()
      .from('anexos')
      .insert({
        projeto_id: a.projetoId,
        versao_id: a.versaoId,
        tipo: a.tipo,
        item_checklist: a.itemChecklist,
        nome: a.nome,
        caminho,
      })
      .select('*')
      .single(),
  ) as Anexo;
}

/** Link temporário (5 minutos) para baixar um arquivo do bucket privado. */
export async function linkTemporario(caminho: string): Promise<string> {
  const { data, error } = await cliente().storage.from(BUCKET).createSignedUrl(caminho, 300);
  if (error || !data) throw new ErroOperacao('Não foi possível gerar o link do arquivo. Tente de novo.');
  return data.signedUrl;
}

/**
 * Guarda o PDF do parecer: envia ao bucket, preenche pareceres.pdf_caminho (o banco só aceita uma vez)
 * e registra em anexos com tipo 'parecer_pdf'.
 */
export async function guardarPdfParecer(
  parecerId: string,
  projetoId: string,
  versaoId: string,
  pdf: Blob,
  nomeArquivo: string,
): Promise<string> {
  const caminho = caminhoAnexo(projetoId, versaoId, nomeArquivo);
  const envio = await cliente().storage.from(BUCKET).upload(caminho, pdf, { upsert: false, contentType: 'application/pdf' });
  if (envio.error) throw new ErroOperacao(`Não foi possível enviar o PDF: ${envio.error.message}`);

  verificar(await cliente().from('pareceres').update({ pdf_caminho: caminho }).eq('id', parecerId));
  verificar(
    await cliente()
      .from('anexos')
      .insert({ projeto_id: projetoId, versao_id: versaoId, tipo: 'parecer_pdf', nome: nomeArquivo, caminho }),
  );
  return caminho;
}
