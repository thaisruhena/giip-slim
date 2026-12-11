import type { LinhaExportacao } from '../dominio/exportacao';

/** Baixa as linhas como planilha .xlsx. */
// A biblioteca de planilhas é grande: só é baixada quando alguém exporta.
export async function baixarXlsx(linhas: LinhaExportacao[], nomeArquivo: string): Promise<void> {
  const { utils, writeFile } = await import('xlsx');
  const planilha = utils.json_to_sheet(linhas);
  const livro = utils.book_new();
  utils.book_append_sheet(livro, planilha, 'Projetos');
  writeFile(livro, nomeArquivo, { compression: true });
}

/**
 * Baixa as linhas como .csv no formato que o Excel em português abre direto:
 * separador ";", vírgula decimal e marca UTF-8 (para os acentos).
 */
export async function baixarCsv(linhas: LinhaExportacao[], nomeArquivo: string): Promise<void> {
  const { utils } = await import('xlsx');
  const linhasPtBr = linhas.map((l) =>
    Object.fromEntries(
      Object.entries(l).map(([k, v]) => [k, typeof v === 'number' ? String(v).replace('.', ',') : (v ?? '')]),
    ),
  );
  const planilha = utils.json_to_sheet(linhasPtBr);
  const csv = utils.sheet_to_csv(planilha, { FS: ';', blankrows: false });
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Baixa um objeto como arquivo .json. */
export function baixarJson(dados: unknown, nomeArquivo: string): void {
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
  baixarBlob(blob, nomeArquivo);
}

/** Baixa um texto como arquivo (ex.: o modelo .csv da importação, com marca UTF-8). */
export function baixarTexto(texto: string, nomeArquivo: string, tipo = 'text/csv;charset=utf-8'): void {
  baixarBlob(new Blob(['\uFEFF', texto], { type: tipo }), nomeArquivo);
}

function baixarBlob(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Lê .csv (separador ";") ou .xlsx (primeira aba) e devolve as linhas como texto. */
export async function lerPlanilha(arquivo: File): Promise<Record<string, string>[]> {
  if (/\.csv$/i.test(arquivo.name) || arquivo.type === 'text/csv') {
    const { lerCsv } = await import('../dominio/importacao');
    return lerCsv(await arquivo.text());
  }
  const { read, utils } = await import('xlsx');
  const livro = read(await arquivo.arrayBuffer(), { type: 'array' });
  const aba = livro.Sheets[livro.SheetNames[0] ?? ''];
  if (!aba) return [];
  const linhas = utils.sheet_to_json<Record<string, unknown>>(aba, { defval: '', raw: true });
  return linhas.map((l) =>
    Object.fromEntries(Object.entries(l).map(([k, v]) => [String(k).trim(), v === null || v === undefined ? '' : String(v).trim()])),
  );
}

/** Linhas genéricas para CSV: listas viram "a | b", objetos viram JSON. */
export function linhasParaCsv(linhas: Record<string, unknown>[]): Record<string, string | number | null>[] {
  return linhas.map((l) =>
    Object.fromEntries(
      Object.entries(l).map(([k, v]) => [
        k,
        v === null || v === undefined
          ? null
          : typeof v === 'number'
            ? v
            : Array.isArray(v)
              ? v.join(' | ')
              : typeof v === 'object'
                ? JSON.stringify(v)
                : String(v),
      ]),
    ),
  );
}
