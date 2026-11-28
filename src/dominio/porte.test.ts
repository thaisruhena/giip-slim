import { describe, expect, it } from 'vitest';
import { CORTES_PADRAO, calcularPorte, corteProximo, cortesDosParametros } from './porte';

describe('calcularPorte', () => {
  it.each([
    [0, 'pequeno'],
    [5_000_000, 'pequeno'],
    [10_000_000, 'pequeno'], // até R$ 10 mi, inclusive
    [10_000_000.01, 'medio'],
    [100_000_000, 'medio'], // até R$ 100 mi, inclusive
    [100_000_000.01, 'grande'],
  ] as const)('R$ %d → %s', (valor, porte) => {
    expect(calcularPorte(valor)).toBe(porte);
  });

  it('sem valor, sem porte', () => {
    expect(calcularPorte(null)).toBeNull();
    expect(calcularPorte(Number.NaN)).toBeNull();
  });

  it('respeita cortes configurados', () => {
    const cortes = { ...CORTES_PADRAO, pequenoMedio: 5_000_000 };
    expect(calcularPorte(6_000_000, cortes)).toBe('medio');
  });
});

describe('corteProximo (aviso de fronteira de 10%)', () => {
  it('a menos de 10% do corte de R$ 10 mi', () => {
    expect(corteProximo(9_100_000)).toBe(10_000_000);
    expect(corteProximo(10_900_000)).toBe(10_000_000);
  });
  it('exatamente a 10% não avisa (a regra é "menos de 10%")', () => {
    expect(corteProximo(9_000_000)).toBeNull();
    expect(corteProximo(11_000_000)).toBeNull();
  });
  it('perto do corte de R$ 100 mi', () => {
    expect(corteProximo(95_000_000)).toBe(100_000_000);
  });
  it('longe dos cortes', () => {
    expect(corteProximo(50_000_000)).toBeNull();
    expect(corteProximo(null)).toBeNull();
  });
});

describe('cortesDosParametros', () => {
  it('lê os valores do banco (jsonb numérico)', () => {
    expect(
      cortesDosParametros({ corte_pequeno_medio: 10000000, corte_medio_grande: 100000000, aviso_fronteira_porte: 0.1 }),
    ).toEqual(CORTES_PADRAO);
  });
  it('usa o padrão se faltar', () => {
    expect(cortesDosParametros({})).toEqual(CORTES_PADRAO);
  });
});
