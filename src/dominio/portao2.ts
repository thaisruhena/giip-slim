// Portão 2: dupla nota nos grandes e próximo passo (especificação, "Dupla nota nos grandes").
// Decisão de 28/11/2026: sem divergência (diferença ≤ 1), valem as notas do analista;
// com divergência (≥ 2 em alguma dimensão), vale o parecer de consenso.

import type { Porte } from './porte';
import { DIMENSOES, type Dimensao, type Notas, type Semaforo } from './semaforo';
import type { Status } from './status';

export const DIFERENCA_DIVERGENCIA = 2;

/** Dimensões em que as notas diferem em 2 pontos ou mais. */
export function dimensoesDivergentes(a: Notas, b: Notas): Dimensao[] {
  return DIMENSOES.filter((d) => Math.abs(a[d] - b[d]) >= DIFERENCA_DIVERGENCIA);
}

export interface ParecerResumo {
  id: string;
  versao_id: string;
  portao: 1 | 2;
  tipo: 'analista' | 'revisor' | 'consenso';
  semaforo: Semaforo;
  autor: string;
  criado_em: string;
}

/** Último parecer de um tipo para a versão (a lista pode vir em qualquer ordem). */
export function ultimoParecer<T extends ParecerResumo>(
  pareceres: T[],
  versaoId: string | undefined,
  portao: 1 | 2,
  tipo: T['tipo'],
): T | undefined {
  return pareceres
    .filter((p) => p.versao_id === versaoId && p.portao === portao && p.tipo === tipo)
    .sort((x, y) => y.criado_em.localeCompare(x.criado_em))[0];
}

export type PassoPortao2 =
  | { tipo: 'aguardando_parecer_analista' }
  | { tipo: 'reformular'; motivo: string }
  | { tipo: 'enviar_cgip' }
  | { tipo: 'enviar_revisao' }
  | { tipo: 'aguardando_revisao' }
  | { tipo: 'exige_consenso'; dimensoes: Dimensao[] }
  | { tipo: 'nenhum' };

interface EntradaPasso<T extends ParecerResumo> {
  status: Status;
  porte: Porte | null;
  versaoId: string | undefined;
  pareceres: T[];
  /** Dimensões divergentes entre analista e revisor (vem do banco: o revisor não vê o analista antes). */
  divergencia: Dimensao[] | null;
}

/** Parecer que vale no Portão 2: consenso posterior à revisão, se houver; senão, o do analista. */
export function parecerVigentePortao2<T extends ParecerResumo>(pareceres: T[], versaoId: string | undefined): T | undefined {
  const consenso = ultimoParecer(pareceres, versaoId, 2, 'consenso');
  const revisor = ultimoParecer(pareceres, versaoId, 2, 'revisor');
  if (consenso && (!revisor || consenso.criado_em > revisor.criado_em)) return consenso;
  return ultimoParecer(pareceres, versaoId, 2, 'analista');
}

export function proximoPassoPortao2<T extends ParecerResumo>(e: EntradaPasso<T>): PassoPortao2 {
  const analista = ultimoParecer(e.pareceres, e.versaoId, 2, 'analista');

  if (e.status === 'analise_p2') {
    if (!analista) return { tipo: 'aguardando_parecer_analista' };
    if (analista.semaforo === 'vermelho') return { tipo: 'reformular', motivo: 'Parecer vermelho no Portão 2' };
    return e.porte === 'grande' ? { tipo: 'enviar_revisao' } : { tipo: 'enviar_cgip' };
  }

  if (e.status === 'revisao_independente') {
    const revisor = ultimoParecer(e.pareceres, e.versaoId, 2, 'revisor');
    if (!revisor) return { tipo: 'aguardando_revisao' };
    const consenso = ultimoParecer(e.pareceres, e.versaoId, 2, 'consenso');
    const temConsenso = Boolean(consenso && consenso.criado_em > revisor.criado_em);
    if (e.divergencia && e.divergencia.length > 0 && !temConsenso) {
      return { tipo: 'exige_consenso', dimensoes: e.divergencia };
    }
    const vigente = parecerVigentePortao2(e.pareceres, e.versaoId);
    // O revisor não vê o parecer do analista até registrar o seu; depois disso, o vigente aparece.
    if (vigente?.semaforo === 'vermelho') return { tipo: 'reformular', motivo: 'Parecer vermelho no Portão 2' };
    return { tipo: 'enviar_cgip' };
  }

  return { tipo: 'nenhum' };
}
