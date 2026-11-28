import { describe, expect, it } from 'vitest';
import {
  diasDesde,
  formatarData,
  formatarDataHora,
  formatarMoeda,
  formatarMoedaCurta,
  formatarPercentual,
  hojeISO,
  lerNumero,
} from './formatos';

describe('formatarMoeda', () => {
  it('formata no padrão brasileiro sem centavos', () => {
    expect(formatarMoeda(1669054.52)).toBe('R$ 1.669.055');
    expect(formatarMoeda(1669054)).toBe('R$ 1.669.054');
  });
  it('com centavos', () => {
    expect(formatarMoeda(1669054.52, { centavos: true })).toBe('R$ 1.669.054,52');
  });
  it('vazio vira travessão', () => {
    expect(formatarMoeda(null)).toBe('—');
    expect(formatarMoeda(undefined)).toBe('—');
  });
  it('negativo', () => {
    expect(formatarMoeda(-1500)).toBe('−R$ 1.500');
  });
});

describe('formatarMoedaCurta', () => {
  it('milhões e bilhões', () => {
    expect(formatarMoedaCurta(11_221_575.33)).toBe('R$ 11,2 mi');
    expect(formatarMoedaCurta(1_500_000_000)).toBe('R$ 1,5 bi');
  });
});

describe('formatarPercentual', () => {
  it('TIR do caso Protásio', () => {
    expect(formatarPercentual(0.2058)).toBe('20,6%');
  });
  it('casas configuráveis', () => {
    expect(formatarPercentual(0.3, 0)).toBe('30%');
  });
});

describe('formatarData', () => {
  it('data pura não sofre efeito de fuso', () => {
    expect(formatarData('2026-12-01')).toBe('01/12/2026');
  });
  it('data e hora em UTC vira data de Brasília', () => {
    expect(formatarData('2026-12-01T02:00:00Z')).toBe('30/11/2026');
  });
  it('data e hora', () => {
    expect(formatarDataHora('2026-11-28T21:30:00Z')).toBe('28/11/2026 às 18:30');
  });
  it('vazio', () => {
    expect(formatarData(null)).toBe('—');
  });
});

describe('lerNumero', () => {
  it.each([
    ['1.669.054,52', 1669054.52],
    ['1669054.52', 1669054.52],
    ['1669054,52', 1669054.52],
    ['R$ 10.000.000', 10000000],
    ['R$ 10.000.000,00', 10000000],
    ['10.000', 10000],
    ['10,5', 10.5],
    ['0', 0],
    ['  2.500  ', 2500],
    ['-1.500,25', -1500.25],
    ['3.5', 3.5],
  ])('"%s" → %d', (texto, esperado) => {
    expect(lerNumero(texto)).toBeCloseTo(esperado, 6);
  });

  it.each(['', '   ', 'abc', '1,2,3', '1.2.3', '12.34.567', '1.669,054,52', 'R$'])('"%s" não é número', (texto) => {
    expect(lerNumero(texto)).toBeNull();
  });
});

describe('datas auxiliares', () => {
  it('hojeISO usa o fuso de Brasília', () => {
    expect(hojeISO(new Date('2026-12-01T02:00:00Z'))).toBe('2026-11-30');
  });
  it('diasDesde', () => {
    expect(diasDesde('2026-11-20T12:00:00Z', new Date('2026-11-28T13:00:00Z'))).toBe(8);
    expect(diasDesde(null)).toBeNull();
  });
});
