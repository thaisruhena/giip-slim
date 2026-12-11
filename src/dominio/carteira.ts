// Carteira priorizada (especificação, "Carteira priorizada") e desembolsos por ano.
// Definições da Etapa 4: sem cronograma (pequenos), o custo total entra no primeiro ano da simulação;
// o custeio futuro vem da proposta (a partir do ano seguinte ao fim do cronograma) ou da ficha
// (custeio anual a partir do ano seguinte, por 10 anos).

import type { FichaPerfil } from './fichaPerfil';
import type { Porte } from './porte';
import type { Proposta } from './proposta';
import type { Semaforo } from './semaforo';

export const ANOS_CUSTEIO_FUTURO = 10;

export interface ProjetoCarteira {
  id: string;
  nome: string;
  orgao: string;
  porte: Porte | null;
  semaforo: Semaforo | null;
  notaPonderada: number | null;
  /** IVAN da alternativa recomendada no último cálculo completo (desempate nos grandes). */
  ivan: number | null;
  valor: number | null;
  /** Fontes prováveis (ficha) e fontes por ano (proposta). */
  fontes: string[];
  /** Desembolso por ano do cronograma; vazio quando não há cronograma. */
  cronograma: Map<number, number>;
}

// ---------------------------------------------------------------- Desembolso e custeio

/** Desembolso por ano: o cronograma da proposta; sem ele, o custo total no primeiro ano. */
export function desembolsoPorAno(p: Pick<ProjetoCarteira, 'cronograma' | 'valor'>, primeiroAno: number): Map<number, number> {
  if (p.cronograma.size) return p.cronograma;
  return p.valor ? new Map([[primeiroAno, p.valor]]) : new Map();
}

/** Cronograma da proposta somado por ano (linhas com ano e valor válidos). */
export function cronogramaDaProposta(proposta: Proposta | null): Map<number, number> {
  const m = new Map<number, number>();
  for (const c of proposta?.financeira.cronograma ?? []) {
    const ano = Number(c.ano);
    if (Number.isInteger(ano) && ano > 1900 && (c.valor ?? 0) > 0) m.set(ano, (m.get(ano) ?? 0) + (c.valor as number));
  }
  return m;
}

/** Custeio por ano calendário nos 10 anos seguintes ao ano atual. */
export function custeioFuturo(proposta: Proposta | null, ficha: FichaPerfil | null, anoAtual: number): Map<number, number> {
  const m = new Map<number, number>();
  const linhas = proposta?.financeira.custeio.linhas ?? [];
  if (linhas.some((l) => l.valores.some((v) => (v ?? 0) > 0))) {
    const cron = cronogramaDaProposta(proposta);
    const inicio = cron.size ? Math.max(...cron.keys()) + 1 : anoAtual + 1;
    for (let k = 0; k < ANOS_CUSTEIO_FUTURO; k++) {
      const total = linhas.reduce((s, l) => s + (l.valores[k] ?? 0), 0);
      if (total) m.set(inicio + k, total);
    }
  } else if ((ficha?.custeio.valorAnual ?? 0) > 0) {
    for (let k = 1; k <= ANOS_CUSTEIO_FUTURO; k++) m.set(anoAtual + k, ficha!.custeio.valorAnual!);
  }
  // Só os 10 anos seguintes ao atual
  for (const ano of [...m.keys()]) if (ano <= anoAtual || ano > anoAtual + ANOS_CUSTEIO_FUTURO) m.delete(ano);
  return m;
}

// ---------------------------------------------------------------- Ordem

const ORDEM_SEMAFORO: Record<string, number> = { verde: 0, amarelo: 1 };

/** Verdes antes de amarelos; cada grupo pela nota ponderada; desempate pelo IVAN nos grandes. */
export function compararCarteira(a: ProjetoCarteira, b: ProjetoCarteira): number {
  const s = (ORDEM_SEMAFORO[a.semaforo ?? ''] ?? 2) - (ORDEM_SEMAFORO[b.semaforo ?? ''] ?? 2);
  if (s) return s;
  const n = (b.notaPonderada ?? -1) - (a.notaPonderada ?? -1);
  if (n) return n;
  if (a.porte === 'grande' && b.porte === 'grande') {
    const i = (b.ivan ?? -Infinity) - (a.ivan ?? -Infinity);
    if (i && Number.isFinite(i)) return i;
    if ((a.ivan == null) !== (b.ivan == null)) return a.ivan == null ? 1 : -1;
  }
  return a.nome.localeCompare(b.nome, 'pt-BR');
}

export interface AjusteManual {
  projetoId: string;
  /** Posição desejada (1 = primeiro). */
  posicao: number;
  justificativa: string;
  autor: string;
  criadoEm: string;
}

export interface ItemFila<T extends ProjetoCarteira = ProjetoCarteira> {
  projeto: T;
  posicao: number;
  posicaoAutomatica: number;
  ajuste: AjusteManual | null;
}

/** Ordem automática e, por cima, os ajustes manuais (o último de cada projeto, aplicados na ordem em que foram feitos). */
export function ordenarCarteira<T extends ProjetoCarteira>(projetos: T[], ajustes: AjusteManual[]): ItemFila<T>[] {
  const auto = [...projetos].sort(compararCarteira);
  const posAuto = new Map(auto.map((p, i) => [p.id, i + 1]));
  const ultimo = new Map<string, AjusteManual>();
  for (const a of [...ajustes].sort((x, y) => x.criadoEm.localeCompare(y.criadoEm))) {
    if (posAuto.has(a.projetoId)) ultimo.set(a.projetoId, a);
  }
  const fila = [...auto];
  for (const a of [...ultimo.values()].sort((x, y) => x.criadoEm.localeCompare(y.criadoEm))) {
    const i = fila.findIndex((p) => p.id === a.projetoId);
    const [p] = fila.splice(i, 1);
    fila.splice(Math.min(Math.max(a.posicao, 1), fila.length + 1) - 1, 0, p!);
  }
  return fila.map((p, i) => ({ projeto: p, posicao: i + 1, posicaoAutomatica: posAuto.get(p.id)!, ajuste: ultimo.get(p.id) ?? null }));
}

/** Lê um ajuste gravado em eventos (tipo 'outro', de = 'prioridade', para = posição). */
export function ajusteDoEvento(e: { projeto_id: string; tipo: string; de: string | null; para: string | null; motivo: string | null; autor: string; criado_em: string }): AjusteManual | null {
  if (e.tipo !== 'outro' || e.de !== 'prioridade') return null;
  const posicao = Number(e.para);
  if (!Number.isInteger(posicao) || posicao < 1) return null;
  return { projetoId: e.projeto_id, posicao, justificativa: e.motivo ?? '', autor: e.autor, criadoEm: e.criado_em };
}

// ---------------------------------------------------------------- Simulação de orçamento

export interface ResultadoSimulacao {
  cabe: Map<string, boolean>;
  /** Fora da fonte escolhida (não entra na conta). */
  foraDaFonte: Set<string>;
  /** Desembolso acumulado dos que cabem e orçamento acumulado, por ano. */
  porAno: { ano: number; disponivelAcumulado: number; usadoAcumulado: number }[];
}

/**
 * Percorre a fila; o projeto cabe se, somado aos que já couberam, o desembolso ACUMULADO
 * até cada ano não passa do orçamento ACUMULADO até aquele ano (sobra de um ano passa para o seguinte).
 * Quem não cabe é pulado, e a fila continua.
 */
export function simularOrcamento(
  fila: ItemFila[],
  orcamento: Map<number, number>,
  primeiroAno: number,
  fonte: string | null,
): ResultadoSimulacao {
  const desembolsos = new Map(fila.map((f) => [f.projeto.id, desembolsoPorAno(f.projeto, primeiroAno)]));
  const anosSet = new Set<number>([...orcamento.keys()]);
  for (const d of desembolsos.values()) for (const a of d.keys()) anosSet.add(a);
  const anos = [...anosSet].sort((a, b) => a - b);
  const acumular = (m: Map<number, number>) => {
    let s = 0;
    return anos.map((a) => (s += m.get(a) ?? 0));
  };
  const disponivel = acumular(orcamento);
  const usado = anos.map(() => 0);
  const cabe = new Map<string, boolean>();
  const foraDaFonte = new Set<string>();
  const norm = (s: string) => s.trim().toLowerCase();

  for (const f of fila) {
    if (fonte && !f.projeto.fontes.some((x) => norm(x) === norm(fonte))) {
      foraDaFonte.add(f.projeto.id);
      continue;
    }
    const d = acumular(desembolsos.get(f.projeto.id)!);
    const ok = d.some((v) => v > 0) && anos.every((_, i) => usado[i]! + d[i]! <= disponivel[i]! + 0.005);
    cabe.set(f.projeto.id, ok);
    if (ok) anos.forEach((_, i) => (usado[i]! += d[i]!));
  }
  return { cabe, foraDaFonte, porAno: anos.map((ano, i) => ({ ano, disponivelAcumulado: disponivel[i]!, usadoAcumulado: usado[i]! })) };
}

// ---------------------------------------------------------------- Montagem a partir do banco

export interface EntradaMontagem {
  projeto: {
    id: string; nome: string; orgao: string; porte: Porte | null; semaforo_atual: Semaforo | null;
    nota_ponderada_atual: number | null; valor_estimado: number | null; origem_recurso: string[];
  };
  ficha: FichaPerfil | null;
  proposta: Proposta | null;
  /** Resultados do último cálculo do motor (para o IVAN da recomendada). */
  avaliacao: { recomendada: string | null; alternativas: { alt: string; ivan: number | null }[] } | null;
}

export function montarProjetoCarteira(e: EntradaMontagem): ProjetoCarteira {
  const fontes = new Set<string>([
    ...e.projeto.origem_recurso,
    ...(e.ficha?.fontes.lista ?? []),
    ...(e.proposta?.financeira.fontes.map((f) => f.fonte).filter(Boolean) ?? []),
  ]);
  const rec = e.avaliacao?.alternativas.find((a) => a.alt === e.avaliacao?.recomendada);
  return {
    id: e.projeto.id,
    nome: e.projeto.nome,
    orgao: e.projeto.orgao,
    porte: e.projeto.porte,
    semaforo: e.projeto.semaforo_atual,
    notaPonderada: e.projeto.nota_ponderada_atual,
    ivan: rec?.ivan ?? null,
    valor: e.projeto.valor_estimado,
    fontes: [...fontes],
    cronograma: cronogramaDaProposta(e.proposta),
  };
}
