import { describe, expect, it } from 'vitest';
import { calcularNotaPonderada, notaPonderadaParaOrdenar, PESOS_PADRAO, pesosDosParametros } from './notaPonderada';
import { calcularSemaforo, type Notas } from './semaforo';

const notas = (e: number, ec: number, f: number, g: number) =>
  ({ estrategica: e, economica: ec, financeira: f, gerencial: g }) as Notas;

describe('calcularSemaforo', () => {
  it('vermelho se alguma nota é 0', () => {
    expect(calcularSemaforo(notas(3, 3, 3, 0))).toBe('vermelho');
    expect(calcularSemaforo(notas(0, 1, 2, 3))).toBe('vermelho');
  });
  it('amarelo se nenhuma 0 e ao menos uma 1', () => {
    expect(calcularSemaforo(notas(3, 1, 3, 3))).toBe('amarelo');
    expect(calcularSemaforo(notas(1, 1, 1, 1))).toBe('amarelo');
  });
  it('verde se todas ≥ 2', () => {
    expect(calcularSemaforo(notas(2, 2, 2, 2))).toBe('verde');
    expect(calcularSemaforo(notas(3, 2, 3, 2))).toBe('verde');
  });
});

describe('calcularNotaPonderada', () => {
  it('todas 3 dá 100', () => {
    expect(calcularNotaPonderada(notas(3, 3, 3, 3))).toBe(100);
  });
  it('todas 0 dá 0', () => {
    expect(calcularNotaPonderada(notas(0, 0, 0, 0))).toBe(0);
  });
  it('pesos padrão 0,30/0,30/0,25/0,15', () => {
    // (0,30·3 + 0,30·2 + 0,25·2 + 0,15·1) / 3 × 100 = 2,15 / 3 × 100 = 71,67
    expect(calcularNotaPonderada(notas(3, 2, 2, 1))).toBe(71.67);
  });
  it('usa os pesos informados', () => {
    const pesos = { estrategica: 1, economica: 0, financeira: 0, gerencial: 0 };
    expect(calcularNotaPonderada(notas(3, 0, 0, 0), pesos)).toBe(100);
  });
  it('vermelho não entra na ordenação', () => {
    expect(notaPonderadaParaOrdenar(40, 'vermelho')).toBeNull();
    expect(notaPonderadaParaOrdenar(71.67, 'amarelo')).toBe(71.67);
  });
});

describe('pesosDosParametros', () => {
  it('lê o jsonb do banco', () => {
    expect(pesosDosParametros({ estrategica: 0.3, economica: 0.3, financeira: 0.25, gerencial: 0.15 })).toEqual(PESOS_PADRAO);
  });
  it('padrão quando ausente', () => {
    expect(pesosDosParametros(null)).toEqual(PESOS_PADRAO);
  });
});
