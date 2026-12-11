import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sensibilidade, tetoNotaEconomica, valoresCriticos, vplAjustado } from './analises';
import { calc, normalizarCaso } from './motor';
import { parametrosDoMotor, PAR0 } from './parametros';
import type { Caso } from './tipos';

const casos = JSON.parse(readFileSync(new URL('../../docs/referencia/casos-teste.json', import.meta.url), 'utf-8'));
const PAR = { ...PAR0, categorias: Object.fromEntries(casos.categorias_fc as [string, number][]) };
const protasio = () => normalizarCaso(structuredClone(casos.protasio) as Caso);

describe('parâmetros do motor', () => {
  it('o seed do banco reproduz o PAR0 e os fatores de conversão da referência', () => {
    const sql = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf-8');
    const brutos: Record<string, unknown> = {};
    for (const m of sql.matchAll(/\('([a-z_0-9]+)',\s*'((?:[^']|'')*)',\s*'2026-01-01'/g)) {
      brutos[m[1]!] = JSON.parse(m[2]!.replace(/''/g, "'"));
    }
    const par = parametrosDoMotor(brutos);
    expect({ ...par, categorias: {} }).toEqual(PAR0);
    expect(par.categorias).toEqual(Object.fromEntries(casos.categorias_fc));
  });
  it('parâmetro ausente usa o PAR0', () => {
    expect(parametrosDoMotor({}).tsd).toBe(0.085);
  });
});

describe('sensibilidade e valores críticos', () => {
  const R = calc(protasio(), PAR);
  const a1 = R.alts[0]!;
  it('cenário base = VPL do motor', () => {
    expect(sensibilidade(protasio(), PAR, 'A1')[0]!.vpl).toBeCloseTo(a1.vpl, 6);
  });
  it('benefícios −15% reduzem o VPL em 15% do VP dos benefícios', () => {
    expect(vplAjustado(a1, 0.85)).toBeCloseTo(a1.vpl - 0.15 * a1.vpbt, 6);
  });
  it('a queda crítica dos benefícios zera o VPL', () => {
    const v = valoresCriticos(a1);
    expect(vplAjustado(a1, 1 - v.quedaBeneficios!)).toBeCloseTo(0, 4);
    expect(vplAjustado(a1, 1, 1 + v.altaCustos!)).toBeCloseTo(0, 4);
    expect(v.taxaCritica).toBe(a1.tir);
  });
  it('taxa mais alta reduz o VPL', () => {
    const s = sensibilidade(protasio(), PAR, 'A1');
    const t6 = s.find((x) => x.rotulo.includes('6%'))!.vpl!;
    const t12 = s.find((x) => x.rotulo.includes('12%'))!.vpl!;
    expect(t6).toBeGreaterThan(a1.vpl);
    expect(t12).toBeLessThan(a1.vpl);
  });
});

describe('teto da nota Econômica', () => {
  it('crítico em aberto → 1', () => {
    expect(tetoNotaEconomica([{ st: 'CRÍTICO' }, { st: 'OK' }])).toBe(1);
  });
  it('mais de dois de atenção → 2', () => {
    expect(tetoNotaEconomica([{ st: 'ATENÇÃO' }, { st: 'ATENÇÃO' }, { st: 'ATENÇÃO' }])).toBe(2);
    expect(tetoNotaEconomica([{ st: 'ATENÇÃO' }, { st: 'ATENÇÃO' }])).toBe(3);
  });
  it('justificado não conta', () => {
    expect(tetoNotaEconomica([{ st: 'JUSTIFICADO' }, { st: 'INFO' }])).toBe(3);
  });
  it('Protásio: 1 crítico (valor residual) → teto 1; justificando, cai para 2 (3 de atenção)', () => {
    const R = calc(protasio(), PAR);
    expect(tetoNotaEconomica(R.alerts)).toBe(1);
    const c = protasio();
    const critico = R.alerts.find((a) => a.st === 'CRÍTICO')!;
    c.justificativas = { [critico.key]: 'Característica do caso: benefícios de longo prazo.' };
    expect(tetoNotaEconomica(calc(c, PAR).alerts)).toBe(2);
  });
});
