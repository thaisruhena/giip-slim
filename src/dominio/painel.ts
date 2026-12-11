// Indicadores do painel (especificação, "Indicadores do painel"). Funções puras sobre os dados do banco.

import { condicaoVencida, type SituacaoCondicao } from './condicoes';
import { diasDesde } from './formatos';
import { parecerVigentePortao2, ultimoParecer, type ParecerResumo } from './portao2';
import type { Porte } from './porte';
import { DIMENSOES, type Dimensao, type Nota, type Semaforo } from './semaforo';
import { STATUS, type Status } from './status';

export interface ProjetoPainel {
  id: string;
  nome: string;
  orgao: string;
  eixo: string | null;
  porte: Porte | null;
  status: Status;
  valor_estimado: number | null;
  regioes_funcionais: string[];
  origem_recurso: string[];
  teste_retroativo: boolean;
}

export interface FiltrosPainel {
  conjunto: 'real' | 'retroativo';
  eixo: string;
  orgao: string;
  porte: string;
  regiao: string;
  origem: string;
}

export const FILTROS_VAZIOS: FiltrosPainel = { conjunto: 'real', eixo: '', orgao: '', porte: '', regiao: '', origem: '' };

export function aplicarFiltros<T extends ProjetoPainel>(projetos: T[], f: FiltrosPainel): T[] {
  return projetos.filter(
    (p) =>
      p.teste_retroativo === (f.conjunto === 'retroativo') &&
      (!f.eixo || p.eixo === f.eixo) &&
      (!f.orgao || p.orgao === f.orgao) &&
      (!f.porte || p.porte === f.porte) &&
      (!f.regiao || p.regioes_funcionais.includes(f.regiao)) &&
      (!f.origem || p.origem_recurso.includes(f.origem)),
  );
}

// ---------------------------------------------------------------- 1. Projetos por status

export function projetosPorStatus(projetos: ProjetoPainel[]): { status: Status; quantidade: number; valor: number }[] {
  return STATUS.map((status) => {
    const doStatus = projetos.filter((p) => p.status === status);
    return { status, quantidade: doStatus.length, valor: doStatus.reduce((s, p) => s + (p.valor_estimado ?? 0), 0) };
  }).filter((x) => x.quantidade > 0);
}

// ---------------------------------------------------------------- 2 e 3. Semáforo e dimensões

export interface ParecerPainel extends ParecerResumo {
  projeto_id: string;
  nota_estrategica: Nota;
  nota_economica: Nota;
  nota_financeira: Nota;
  nota_gerencial: Nota;
}

/** Parecer que vale em cada portão de cada projeto (P1: último do analista; P2: consenso ou analista). */
export function pareceresVigentes<T extends ParecerPainel>(pareceres: T[], idsProjetos: Set<string>): { portao: 1 | 2; parecer: T }[] {
  const porProjeto = new Map<string, T[]>();
  for (const p of pareceres) {
    if (!idsProjetos.has(p.projeto_id)) continue;
    const l = porProjeto.get(p.projeto_id) ?? [];
    l.push(p);
    porProjeto.set(p.projeto_id, l);
  }
  const out: { portao: 1 | 2; parecer: T }[] = [];
  for (const lista of porProjeto.values()) {
    const ultimoDe = (portao: 1 | 2) =>
      lista.filter((p) => p.portao === portao).sort((a, b) => b.criado_em.localeCompare(a.criado_em))[0];
    const p1Ultimo = ultimoDe(1);
    if (p1Ultimo) {
      const p1 = ultimoParecer(lista, p1Ultimo.versao_id, 1, 'analista');
      if (p1) out.push({ portao: 1, parecer: p1 });
    }
    const p2Ultimo = ultimoDe(2);
    if (p2Ultimo) {
      const p2 = parecerVigentePortao2(lista, p2Ultimo.versao_id);
      if (p2) out.push({ portao: 2, parecer: p2 });
    }
  }
  return out;
}

export type ContagemSemaforo = Record<Semaforo, number>;

export function semaforoPorPortao(vigentes: { portao: 1 | 2; parecer: ParecerPainel }[]): Record<1 | 2, ContagemSemaforo> {
  const vazio = (): ContagemSemaforo => ({ verde: 0, amarelo: 0, vermelho: 0 });
  const r = { 1: vazio(), 2: vazio() };
  for (const v of vigentes) r[v.portao][v.parecer.semaforo] += 1;
  return r;
}

/** Quantas notas 0 e 1 cada dimensão recebeu nos pareceres que valem. */
export function dimensoesQueReprovam(vigentes: { parecer: ParecerPainel }[]): { dimensao: Dimensao; zeros: number; uns: number }[] {
  return DIMENSOES.map((d) => {
    const notas = vigentes.map((v) => v.parecer[`nota_${d}`]);
    return { dimensao: d, zeros: notas.filter((n) => n === 0).length, uns: notas.filter((n) => n === 1).length };
  }).sort((a, b) => b.zeros + b.uns - (a.zeros + a.uns));
}

// ---------------------------------------------------------------- 4. Tempo por etapa

export interface EventoStatus {
  projeto_id: string;
  tipo: string;
  para: string | null;
  criado_em: string;
}

export function mediana(valores: number[]): number | null {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}

/** Mediana de dias em cada status (as passagens concluídas e a etapa atual, contada até agora). */
export function tempoPorEtapa(eventos: EventoStatus[], idsProjetos: Set<string>, agora = new Date()): { status: Status; mediana: number; passagens: number }[] {
  const porProjeto = new Map<string, EventoStatus[]>();
  for (const e of eventos) {
    if (e.tipo !== 'status' || !e.para || !idsProjetos.has(e.projeto_id)) continue;
    const l = porProjeto.get(e.projeto_id) ?? [];
    l.push(e);
    porProjeto.set(e.projeto_id, l);
  }
  const dias = new Map<Status, number[]>();
  for (const lista of porProjeto.values()) {
    lista.sort((a, b) => a.criado_em.localeCompare(b.criado_em));
    lista.forEach((e, i) => {
      const fim = lista[i + 1]?.criado_em;
      const d = fim ? (new Date(fim).getTime() - new Date(e.criado_em).getTime()) / 86_400_000 : diasDesde(e.criado_em, agora) ?? 0;
      const st = e.para as Status;
      dias.set(st, [...(dias.get(st) ?? []), Math.max(0, d)]);
    });
  }
  return STATUS.filter((s) => dias.has(s) && s !== 'arquivado').map((s) => ({
    status: s,
    mediana: Math.round((mediana(dias.get(s)!) ?? 0) * 10) / 10,
    passagens: dias.get(s)!.length,
  }));
}

// ---------------------------------------------------------------- 5. Condições vencidas

export interface CondicaoPainel {
  id: string;
  projeto_id: string;
  descricao: string;
  prazo: string;
  responsavel: string;
  situacao: SituacaoCondicao;
}

export function condicoesVencidas<T extends CondicaoPainel>(condicoes: T[], idsProjetos: Set<string>, hoje: string): T[] {
  return condicoes
    .filter((c) => idsProjetos.has(c.projeto_id) && condicaoVencida(c, hoje))
    .sort((a, b) => a.prazo.localeCompare(b.prazo));
}

// ---------------------------------------------------------------- 6 e 7. Somas por ano

/** Soma mapas ano → valor, nos anos pedidos, com o acumulado. */
export function somarPorAno(mapas: Map<number, number>[], anos: number[]): { ano: number; valor: number; acumulado: number }[] {
  let acc = 0;
  return anos.map((ano) => {
    const valor = mapas.reduce((s, m) => s + (m.get(ano) ?? 0), 0);
    acc += valor;
    return { ano, valor, acumulado: acc };
  });
}
