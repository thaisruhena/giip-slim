import { describe, expect, it } from 'vitest';
import { condicaoVencida, pendenciasCondicao, situacaoExibida } from './condicoes';

describe('condições', () => {
  const hoje = '2026-11-28';

  it('aberta com prazo passado está vencida', () => {
    expect(condicaoVencida({ situacao: 'aberta', prazo: '2026-11-27' }, hoje)).toBe(true);
    expect(situacaoExibida({ situacao: 'aberta', prazo: '2026-11-27' }, hoje)).toBe('vencida');
  });

  it('prazo hoje ainda não venceu', () => {
    expect(condicaoVencida({ situacao: 'aberta', prazo: hoje }, hoje)).toBe(false);
  });

  it('cumprida nunca aparece como vencida', () => {
    expect(situacaoExibida({ situacao: 'cumprida', prazo: '2020-01-01' }, hoje)).toBe('cumprida');
  });

  it('pendências de uma condição nova', () => {
    expect(pendenciasCondicao({ descricao: '', dimensao: '', prazo: '', responsavel: '' })).toHaveLength(4);
    expect(
      pendenciasCondicao({ descricao: 'Apresentar linha de base', dimensao: 'estrategica', prazo: '2027-03-31', responsavel: 'Fulana' }),
    ).toEqual([]);
  });
});
