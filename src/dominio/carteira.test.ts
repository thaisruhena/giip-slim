import { describe, expect, it } from 'vitest';
import { ajusteDoEvento, compararCarteira, custeioFuturo, desembolsoPorAno, ordenarCarteira, simularOrcamento, type ProjetoCarteira } from './carteira';
import { fichaVazia } from './fichaPerfil';
import { aplicarFiltros, dimensoesQueReprovam, mediana, pareceresVigentes, projetosPorStatus, semaforoPorPortao, somarPorAno, tempoPorEtapa, condicoesVencidas, FILTROS_VAZIOS, type ParecerPainel, type ProjetoPainel } from './painel';
import { normalizarProposta } from './proposta';

const proj = (id: string, extra: Partial<ProjetoCarteira> = {}): ProjetoCarteira => ({
  id, nome: id, orgao: 'X', porte: 'medio', semaforo: 'verde', notaPonderada: 70, ivan: null, valor: 1000, fontes: ['Tesouro'], cronograma: new Map(), ...extra,
});

describe('ordem da carteira', () => {
  it('verdes antes de amarelos, depois pela nota', () => {
    const fila = [proj('a', { semaforo: 'amarelo', notaPonderada: 99 }), proj('b', { notaPonderada: 60 }), proj('c', { notaPonderada: 80 })].sort(compararCarteira);
    expect(fila.map((p) => p.id)).toEqual(['c', 'b', 'a']);
  });
  it('desempate pelo IVAN só entre grandes', () => {
    const g1 = proj('g1', { porte: 'grande', ivan: 0.5 });
    const g2 = proj('g2', { porte: 'grande', ivan: 1.2 });
    expect([g1, g2].sort(compararCarteira).map((p) => p.id)).toEqual(['g2', 'g1']);
    const m = proj('m', { porte: 'medio', ivan: 9 });
    expect([m, g1].sort(compararCarteira).map((p) => p.id)).toEqual(['g1', 'm']); // empate e porte diferente → nome
  });
  it('ajuste manual move para a posição pedida e o último ajuste vale', () => {
    const ps = [proj('a', { notaPonderada: 90 }), proj('b', { notaPonderada: 80 }), proj('c', { notaPonderada: 70 })];
    const fila = ordenarCarteira(ps, [
      { projetoId: 'c', posicao: 2, justificativa: 'x', autor: 'u', criadoEm: '2026-12-01' },
      { projetoId: 'c', posicao: 1, justificativa: 'urgência', autor: 'u', criadoEm: '2026-12-02' },
      { projetoId: 'fora', posicao: 1, justificativa: 'y', autor: 'u', criadoEm: '2026-12-03' },
    ]);
    expect(fila.map((f) => f.projeto.id)).toEqual(['c', 'a', 'b']);
    expect(fila[0]!.ajuste!.justificativa).toBe('urgência');
    expect(fila[0]!.posicaoAutomatica).toBe(3);
  });
  it('lê o ajuste gravado como evento', () => {
    expect(ajusteDoEvento({ projeto_id: 'p', tipo: 'outro', de: 'prioridade', para: '2', motivo: 'm', autor: 'a', criado_em: 't' })).toMatchObject({ posicao: 2 });
    expect(ajusteDoEvento({ projeto_id: 'p', tipo: 'status', de: 'prioridade', para: '2', motivo: 'm', autor: 'a', criado_em: 't' })).toBeNull();
  });
});

describe('simulação de orçamento pelo acumulado', () => {
  const fila = ordenarCarteira(
    [
      proj('a', { notaPonderada: 90, cronograma: new Map([[2027, 60], [2028, 40]]) }),
      proj('b', { notaPonderada: 80, cronograma: new Map([[2027, 50]]) }),
      proj('c', { notaPonderada: 70, valor: 30 }), // sem cronograma: tudo no primeiro ano
      proj('d', { notaPonderada: 60, fontes: ['Funrigs'], valor: 10 }),
    ],
    [],
  );
  const orc = new Map([[2027, 100], [2028, 50]]);

  it('pula quem não cabe e continua a fila', () => {
    const r = simularOrcamento(fila, orc, 2027, null);
    expect(r.cabe.get('a')).toBe(true); // 60 ≤ 100; 100 ≤ 150
    expect(r.cabe.get('b')).toBe(false); // 110 > 100 em 2027
    expect(r.cabe.get('c')).toBe(true); // 90 ≤ 100; 130 ≤ 150
    expect(r.cabe.get('d')).toBe(true); // 100 ≤ 100
  });
  it('a sobra de um ano passa para o seguinte (acumulado)', () => {
    const f = ordenarCarteira([proj('x', { cronograma: new Map([[2028, 140]]) })], []);
    expect(simularOrcamento(f, orc, 2027, null).cabe.get('x')).toBe(true); // 140 ≤ 150 acumulado até 2028
  });
  it('filtro de fonte', () => {
    const r = simularOrcamento(fila, orc, 2027, 'Funrigs');
    expect(r.foraDaFonte.has('a')).toBe(true);
    expect(r.cabe.get('d')).toBe(true);
  });
  it('desembolso sem cronograma vai para o primeiro ano', () => {
    expect([...desembolsoPorAno({ cronograma: new Map(), valor: 5 }, 2027)]).toEqual([[2027, 5]]);
  });
});

describe('custeio futuro', () => {
  it('da ficha: custeio anual nos 10 anos seguintes', () => {
    const f = fichaVazia();
    f.custeio.valorAnual = 100;
    const m = custeioFuturo(null, f, 2026);
    expect([...m.keys()]).toEqual([2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036]);
  });
  it('da proposta: a partir do ano seguinte ao fim do cronograma', () => {
    const p = normalizarProposta({});
    p.financeira.cronograma = [{ id: 'a', ano: '2027', valor: 10 }, { id: 'b', ano: '2028', valor: 10 }];
    p.financeira.custeio.linhas = [{ id: 'l', natureza: 'Pessoal', valores: [5, 6, 7, null, null, null, null, null, null, null] }];
    expect([...custeioFuturo(p, null, 2026)]).toEqual([[2029, 5], [2030, 6], [2031, 7]]);
  });
});

const projPainel = (id: string, extra: Partial<ProjetoPainel> = {}): ProjetoPainel => ({
  id, nome: id, orgao: 'DAER', eixo: 'E', porte: 'medio', status: 'analise_p1', valor_estimado: 10, regioes_funcionais: ['RF1'], origem_recurso: ['Funrigs'], teste_retroativo: false, ...extra,
});
let t = 0;
const par = (projeto_id: string, portao: 1 | 2, tipo: ParecerPainel['tipo'], semaforo: ParecerPainel['semaforo'], notas: number[], versao = 'v'): ParecerPainel => ({
  id: `p${++t}`, projeto_id, versao_id: `${projeto_id}-${versao}`, portao, tipo, semaforo, autor: 'a', criado_em: `2026-12-01T00:00:${String(t).padStart(2, '0')}Z`,
  nota_estrategica: notas[0] as 0, nota_economica: notas[1] as 0, nota_financeira: notas[2] as 0, nota_gerencial: notas[3] as 0,
});

describe('indicadores do painel', () => {
  it('filtros e alternância real × retroativo', () => {
    const ps = [projPainel('a'), projPainel('b', { teste_retroativo: true }), projPainel('c', { orgao: 'SES' })];
    expect(aplicarFiltros(ps, FILTROS_VAZIOS).map((p) => p.id)).toEqual(['a', 'c']);
    expect(aplicarFiltros(ps, { ...FILTROS_VAZIOS, conjunto: 'retroativo' }).map((p) => p.id)).toEqual(['b']);
    expect(aplicarFiltros(ps, { ...FILTROS_VAZIOS, orgao: 'SES' }).map((p) => p.id)).toEqual(['c']);
  });
  it('projetos e valor por status', () => {
    expect(projetosPorStatus([projPainel('a'), projPainel('b'), projPainel('c', { status: 'carteira', valor_estimado: 5 })])).toEqual([
      { status: 'analise_p1', quantidade: 2, valor: 20 },
      { status: 'carteira', quantidade: 1, valor: 5 },
    ]);
  });
  it('parecer que vale por portão, semáforo e dimensões que reprovam', () => {
    const lista = [
      par('a', 1, 'analista', 'verde', [3, 2, 2, 2]),
      par('a', 1, 'analista', 'vermelho', [0, 2, 2, 2]), // mais recente: vale
      par('b', 2, 'analista', 'verde', [3, 3, 2, 2]),
      par('b', 2, 'revisor', 'amarelo', [1, 3, 2, 2]),
      par('b', 2, 'consenso', 'amarelo', [2, 1, 2, 2]), // consenso depois da revisão: vale
    ];
    const v = pareceresVigentes(lista, new Set(['a', 'b']));
    expect(semaforoPorPortao(v)).toEqual({ 1: { verde: 0, amarelo: 0, vermelho: 1 }, 2: { verde: 0, amarelo: 1, vermelho: 0 } });
    const d = dimensoesQueReprovam(v);
    expect(d.find((x) => x.dimensao === 'estrategica')).toEqual({ dimensao: 'estrategica', zeros: 1, uns: 0 });
    expect(d.find((x) => x.dimensao === 'economica')).toEqual({ dimensao: 'economica', zeros: 0, uns: 1 });
  });
  it('mediana de dias por etapa', () => {
    expect(mediana([1, 3, 2])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
    const ev = [
      { projeto_id: 'a', tipo: 'status', para: 'rascunho', criado_em: '2026-12-01T00:00:00Z' },
      { projeto_id: 'a', tipo: 'status', para: 'analise_p1', criado_em: '2026-12-05T00:00:00Z' },
      { projeto_id: 'a', tipo: 'porte', para: 'medio', criado_em: '2026-12-06T00:00:00Z' },
    ];
    const r = tempoPorEtapa(ev, new Set(['a']), new Date('2026-12-11T00:00:00Z'));
    expect(r).toEqual([
      { status: 'rascunho', mediana: 4, passagens: 1 },
      { status: 'analise_p1', mediana: 6, passagens: 1 },
    ]);
  });
  it('condições vencidas e somas por ano', () => {
    const c = [
      { id: '1', projeto_id: 'a', descricao: '', prazo: '2026-12-01', responsavel: '', situacao: 'aberta' as const },
      { id: '2', projeto_id: 'a', descricao: '', prazo: '2026-12-01', responsavel: '', situacao: 'cumprida' as const },
      { id: '3', projeto_id: 'z', descricao: '', prazo: '2026-12-01', responsavel: '', situacao: 'aberta' as const },
    ];
    expect(condicoesVencidas(c, new Set(['a']), '2026-12-11').map((x) => x.id)).toEqual(['1']);
    expect(somarPorAno([new Map([[2027, 10]]), new Map([[2027, 5], [2028, 1]])], [2027, 2028])).toEqual([
      { ano: 2027, valor: 15, acumulado: 15 },
      { ano: 2028, valor: 1, acumulado: 16 },
    ]);
  });
});
