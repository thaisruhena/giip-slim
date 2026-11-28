// Ciclo de status (especificação, seção "Ciclo de status").
// O mapa abaixo é IGUAL ao da função mudar_status() do banco (supabase/schema.sql).
// Se um mudar, o outro muda no mesmo PR — o teste "espelha o banco" ajuda a lembrar.

import type { Porte } from './porte';
import type { Semaforo } from './semaforo';

export type Status =
  | 'rascunho'
  | 'analise_p1'
  | 'reformulacao'
  | 'estudos'
  | 'analise_p2'
  | 'revisao_independente'
  | 'aguardando_cgip'
  | 'carteira'
  | 'loa'
  | 'arquivado';

export const STATUS: Status[] = [
  'rascunho',
  'analise_p1',
  'reformulacao',
  'estudos',
  'analise_p2',
  'revisao_independente',
  'aguardando_cgip',
  'carteira',
  'loa',
  'arquivado',
];

export const NOME_STATUS: Record<Status, string> = {
  rascunho: 'Rascunho',
  analise_p1: 'Em análise · Portão 1',
  reformulacao: 'Em reformulação',
  estudos: 'Em estudos',
  analise_p2: 'Em análise · Portão 2',
  revisao_independente: 'Em revisão independente',
  aguardando_cgip: 'Aguardando CGIP',
  carteira: 'Carteira priorizada',
  loa: 'Na LOA',
  arquivado: 'Arquivado',
};

export const TRANSICOES: Readonly<Record<Status, readonly Status[]>> = {
  rascunho: ['analise_p1', 'arquivado'],
  analise_p1: ['estudos', 'carteira', 'reformulacao'],
  reformulacao: ['rascunho', 'estudos', 'arquivado'],
  estudos: ['analise_p2', 'arquivado'],
  analise_p2: ['revisao_independente', 'aguardando_cgip', 'reformulacao'],
  revisao_independente: ['aguardando_cgip', 'reformulacao'],
  aguardando_cgip: ['carteira', 'reformulacao', 'arquivado'],
  carteira: ['loa', 'arquivado'],
  loa: ['arquivado'],
  arquivado: ['rascunho'],
};

export function transicaoPermitidaNoMapa(de: Status, para: Status): boolean {
  return TRANSICOES[de].includes(para);
}

/** Motivo é obrigatório para arquivar, mandar para reformulação e reabrir um arquivado. */
export function exigeMotivo(de: Status, para: Status): boolean {
  return para === 'arquivado' || para === 'reformulacao' || de === 'arquivado';
}

interface ContextoTransicao {
  porte: Porte | null;
  /** Há condição do amarelo que ainda não foi cumprida? */
  temCondicaoPendente: boolean;
  motivo?: string | null;
}

/**
 * Confere a transição com as mesmas regras de mudar_status().
 * Devolve a mensagem de bloqueio (em português) ou null se a transição é válida.
 * O banco confere de novo: esta função só evita oferecer botões que dariam erro.
 */
export function bloqueioDaTransicao(de: Status, para: Status, ctx: ContextoTransicao): string | null {
  if (!transicaoPermitidaNoMapa(de, para)) {
    return `Transição não permitida: ${NOME_STATUS[de]} → ${NOME_STATUS[para]}.`;
  }
  if (exigeMotivo(de, para) && !ctx.motivo?.trim()) return 'Informe o motivo.';
  if (de === 'analise_p1' && para === 'carteira' && ctx.porte !== 'pequeno') {
    return 'Só projetos pequenos vão do Portão 1 direto para a carteira.';
  }
  if (de === 'analise_p1' && para === 'estudos' && ctx.porte === 'pequeno') {
    return 'Projeto pequeno não passa pelo Portão 2.';
  }
  if (para === 'revisao_independente' && ctx.porte !== 'grande') {
    return 'Revisão independente é só para projetos grandes.';
  }
  if (de === 'analise_p2' && para === 'aguardando_cgip' && ctx.porte === 'grande') {
    return 'Projeto grande precisa da revisão independente antes do CGIP.';
  }
  if ((para === 'analise_p2' || para === 'loa') && ctx.temCondicaoPendente) {
    return 'Há condições do amarelo em aberto: cumpra-as antes de seguir.';
  }
  return null;
}

/**
 * Próximo status oferecido depois do parecer do Portão 1.
 * Vermelho → Em reformulação. Verde ou amarelo → Carteira (pequeno) ou Em estudos (médio e grande).
 */
export function proximoStatusAposParecerPortao1(porte: Porte | null, semaforo: Semaforo): Status | null {
  if (semaforo === 'vermelho') return 'reformulacao';
  if (porte === 'pequeno') return 'carteira';
  if (porte === 'medio' || porte === 'grande') return 'estudos';
  return null;
}

/**
 * Transições que a tela Resumo oferece como botão.
 * Ficam de fora as que têm fluxo próprio: enviar ficha (→ Portão 1), decidir depois do parecer
 * (saindo do Portão 1) e as etapas do Portão 2 (Etapa 2).
 */
const COM_FLUXO_PROPRIO: ReadonlySet<Status> = new Set([
  'analise_p1',
  'analise_p2',
  'revisao_independente',
  'aguardando_cgip',
]);

/**
 * Botões genéricos da tela Resumo. Ficam de fora:
 * - saídas do Portão 1, do Portão 2 e da revisão (decididas na aba Parecer);
 * - a decisão do CGIP (painel próprio no Resumo);
 * - na reformulação, volta-se à fase em que o projeto estava: Rascunho (Portão 1)
 *   ou Em estudos (Portão 2, quando já há proposta enviada).
 */
export function transicoesManuais(de: Status, ctx: { temProposta: boolean } = { temProposta: false }): Status[] {
  if (de === 'analise_p1' || de === 'analise_p2' || de === 'revisao_independente' || de === 'aguardando_cgip') return [];
  return TRANSICOES[de].filter((para) => {
    if (COM_FLUXO_PROPRIO.has(para)) return false;
    if (de === 'reformulacao' && para === 'estudos') return ctx.temProposta;
    if (de === 'reformulacao' && para === 'rascunho') return !ctx.temProposta;
    return true;
  });
}

/** Destinos da decisão do CGIP (a partir de Aguardando CGIP). */
export const DECISOES_CGIP: Status[] = ['carteira', 'reformulacao', 'arquivado'];

/** Rótulo do botão para cada destino. */
export function rotuloAcaoStatus(de: Status, para: Status): string {
  if (para === 'arquivado') return 'Arquivar projeto';
  if (de === 'arquivado' && para === 'rascunho') return 'Reabrir projeto';
  if (de === 'reformulacao' && para === 'rascunho') return 'Voltar ao rascunho para reformular';
  if (de === 'reformulacao' && para === 'estudos') return 'Voltar a Em estudos para reformular a proposta';
  if (para === 'reformulacao') return 'Enviar para reformulação';
  if (para === 'carteira') return 'Incluir na carteira priorizada';
  if (para === 'estudos') return 'Liberar para estudos (Portão 2)';
  if (para === 'revisao_independente') return 'Enviar para revisão independente';
  if (para === 'aguardando_cgip') return 'Enviar ao CGIP';
  if (para === 'loa') return 'Registrar entrada na LOA';
  return `Mudar para ${NOME_STATUS[para]}`;
}
