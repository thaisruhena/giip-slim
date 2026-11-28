// Condições do amarelo (especificação, seção "Condições do amarelo").

import type { Dimensao } from './semaforo';

export type SituacaoCondicao = 'aberta' | 'cumprida' | 'vencida';

export interface CondicaoNova {
  descricao: string;
  dimensao: Dimensao | '';
  prazo: string; // aaaa-mm-dd
  responsavel: string;
}

/** Aberta com prazo anterior a hoje = vencida (destacada na tela e no painel). */
export function condicaoVencida(c: { situacao: SituacaoCondicao; prazo: string }, hoje: string): boolean {
  if (c.situacao === 'vencida') return true;
  return c.situacao === 'aberta' && c.prazo < hoje;
}

/** Situação para mostrar: "Cumprida", "Vencida" ou "Aberta". */
export function situacaoExibida(c: { situacao: SituacaoCondicao; prazo: string }, hoje: string): SituacaoCondicao {
  if (c.situacao === 'cumprida') return 'cumprida';
  return condicaoVencida(c, hoje) ? 'vencida' : 'aberta';
}

export const NOME_SITUACAO_CONDICAO: Record<SituacaoCondicao, string> = {
  aberta: 'Aberta',
  cumprida: 'Cumprida',
  vencida: 'Vencida',
};

/** Pendências de uma condição nova antes de registrar o parecer. */
export function pendenciasCondicao(c: CondicaoNova): string[] {
  const p: string[] = [];
  if (!c.descricao.trim()) p.push('descreva a condição');
  if (!c.dimensao) p.push('escolha a dimensão');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.prazo)) p.push('informe o prazo');
  if (!c.responsavel.trim()) p.push('informe o responsável no órgão');
  return p;
}
