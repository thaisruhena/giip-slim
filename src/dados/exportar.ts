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
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
