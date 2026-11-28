import { describe, expect, it } from 'vitest';
import { formatarDataHoraBuild, lerInfoBuild } from './infoBuild';

describe('formatarDataHoraBuild', () => {
  it('mostra data e hora no padrão brasileiro, no horário de Brasília', () => {
    // 21:30 UTC = 18:30 em Brasília (UTC−3)
    expect(formatarDataHoraBuild('2026-11-28T21:30:00Z')).toBe('28/11/2026 às 18:30');
  });

  it('acerta a virada do dia pelo fuso de Brasília', () => {
    // 02:15 UTC do dia 1º = 23:15 do dia anterior em Brasília
    expect(formatarDataHoraBuild('2026-12-01T02:15:00Z')).toBe('30/11/2026 às 23:15');
  });

  it('avisa quando a data é inválida', () => {
    expect(formatarDataHoraBuild('não é data')).toBe('data desconhecida');
  });
});

describe('lerInfoBuild', () => {
  it('traz versão, data do build e commit', () => {
    const info = lerInfoBuild();
    expect(info.versao).toMatch(/^\d+\.\d+\.\d+$/);
    expect(Number.isNaN(new Date(info.dataBuild).getTime())).toBe(false);
    expect(info.commit.length).toBeGreaterThan(0);
  });
});
