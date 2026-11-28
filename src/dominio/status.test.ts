import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  STATUS,
  TRANSICOES,
  bloqueioDaTransicao,
  exigeMotivo,
  proximoStatusAposParecerPortao1,
  transicaoPermitidaNoMapa,
  transicoesManuais,
  type Status,
} from './status';

const semBloqueio = { porte: 'medio' as const, temCondicaoPendente: false, motivo: 'motivo de teste' };

describe('mapa de transições', () => {
  it('espelha o mapa da função mudar_status() do banco', () => {
    const sql = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf-8');
    const trecho = /permitidas jsonb := '(\{[\s\S]*?\})'::jsonb/.exec(sql);
    expect(trecho, 'mapa não encontrado no schema.sql').not.toBeNull();
    const doBanco = JSON.parse(trecho![1]!) as Record<string, string[]>;
    expect(doBanco).toEqual(TRANSICOES);
  });

  it('todo status tem entrada no mapa', () => {
    expect(Object.keys(TRANSICOES).sort()).toEqual([...STATUS].sort());
  });

  // Cada transição fora do mapa é proibida (uma asserção por par).
  const proibidas: [Status, Status][] = [];
  for (const de of STATUS) {
    for (const para of STATUS) {
      if (!TRANSICOES[de].includes(para)) proibidas.push([de, para]);
    }
  }

  it.each(proibidas)('%s → %s é proibida', (de, para) => {
    expect(transicaoPermitidaNoMapa(de, para)).toBe(false);
    expect(bloqueioDaTransicao(de, para, semBloqueio)).toMatch(/^Transição não permitida/);
  });

  it('22 transições permitidas e 78 proibidas (10 × 10 pares)', () => {
    const permitidos = STATUS.flatMap((de) => TRANSICOES[de]).length;
    expect(permitidos).toBe(22);
    expect(proibidas.length).toBe(78);
  });
});

describe('regras extras de mudar_status()', () => {
  it('motivo obrigatório para arquivar, reformular e reabrir', () => {
    expect(exigeMotivo('rascunho', 'arquivado')).toBe(true);
    expect(exigeMotivo('analise_p1', 'reformulacao')).toBe(true);
    expect(exigeMotivo('arquivado', 'rascunho')).toBe(true);
    expect(exigeMotivo('carteira', 'loa')).toBe(false);
    expect(bloqueioDaTransicao('rascunho', 'arquivado', { ...semBloqueio, motivo: '  ' })).toBe('Informe o motivo.');
  });

  it('só pequenos vão do Portão 1 direto para a carteira', () => {
    expect(bloqueioDaTransicao('analise_p1', 'carteira', { ...semBloqueio, porte: 'medio' })).toMatch(/Só projetos pequenos/);
    expect(bloqueioDaTransicao('analise_p1', 'carteira', { ...semBloqueio, porte: 'pequeno' })).toBeNull();
  });

  it('pequeno não vai para estudos', () => {
    expect(bloqueioDaTransicao('analise_p1', 'estudos', { ...semBloqueio, porte: 'pequeno' })).toMatch(/pequeno não passa/);
    expect(bloqueioDaTransicao('analise_p1', 'estudos', { ...semBloqueio, porte: 'grande' })).toBeNull();
  });

  it('revisão independente só para grandes', () => {
    expect(bloqueioDaTransicao('analise_p2', 'revisao_independente', semBloqueio)).toMatch(/só para projetos grandes/);
    expect(bloqueioDaTransicao('analise_p2', 'revisao_independente', { ...semBloqueio, porte: 'grande' })).toBeNull();
  });

  it('grande precisa de revisão antes do CGIP', () => {
    expect(bloqueioDaTransicao('analise_p2', 'aguardando_cgip', { ...semBloqueio, porte: 'grande' })).toMatch(/revisão independente/);
  });

  it('condição pendente bloqueia Portão 2 e LOA', () => {
    const pendente = { ...semBloqueio, temCondicaoPendente: true };
    expect(bloqueioDaTransicao('estudos', 'analise_p2', pendente)).toMatch(/condições do amarelo/);
    expect(bloqueioDaTransicao('carteira', 'loa', pendente)).toMatch(/condições do amarelo/);
    expect(bloqueioDaTransicao('carteira', 'arquivado', pendente)).toBeNull();
  });
});

describe('próximo status depois do parecer do Portão 1', () => {
  it('vermelho vai para reformulação, em qualquer porte', () => {
    expect(proximoStatusAposParecerPortao1('pequeno', 'vermelho')).toBe('reformulacao');
    expect(proximoStatusAposParecerPortao1('grande', 'vermelho')).toBe('reformulacao');
  });
  it('pequeno verde ou amarelo vai para a carteira', () => {
    expect(proximoStatusAposParecerPortao1('pequeno', 'verde')).toBe('carteira');
    expect(proximoStatusAposParecerPortao1('pequeno', 'amarelo')).toBe('carteira');
  });
  it('médio e grande vão para estudos', () => {
    expect(proximoStatusAposParecerPortao1('medio', 'amarelo')).toBe('estudos');
    expect(proximoStatusAposParecerPortao1('grande', 'verde')).toBe('estudos');
  });
});

describe('botões da tela Resumo', () => {
  it('não oferecem transições com fluxo próprio', () => {
    expect(transicoesManuais('rascunho')).toEqual(['arquivado']);
    expect(transicoesManuais('analise_p1')).toEqual([]);
    expect(transicoesManuais('reformulacao')).toEqual(['rascunho', 'arquivado']);
    expect(transicoesManuais('reformulacao', { temProposta: true })).toEqual(['estudos', 'arquivado']);
    expect(transicoesManuais('analise_p2')).toEqual([]);
    expect(transicoesManuais('aguardando_cgip')).toEqual([]);
    expect(transicoesManuais('estudos')).toEqual(['arquivado']);
    expect(transicoesManuais('arquivado')).toEqual(['rascunho']);
    expect(transicoesManuais('carteira')).toEqual(['loa', 'arquivado']);
  });
});
