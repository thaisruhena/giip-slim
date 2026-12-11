// Testes de referência do motor (obrigatórios, ver CLAUDE.md): o motor em TypeScript precisa
// reproduzir docs/referencia/resultados-esperados.json a partir de docs/referencia/casos-teste.json.
// Tolerância: R$ 1 nos valores e 0,0001 na TIR.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calc, irr, normalizarCaso } from './motor';
import type { Caso, ParametrosMotor } from './tipos';

const ler = (arquivo: string) => JSON.parse(readFileSync(new URL(`../../docs/referencia/${arquivo}`, import.meta.url), 'utf-8'));
const casos = ler('casos-teste.json') as { categorias_fc: [string, number][]; protasio: Caso; rodovia: Caso };
const esperados = ler('resultados-esperados.json');

/** PAR0 da referência (docs/referencia/motor-avaliars.mjs). */
export const PAR0_REFERENCIA: Omit<ParametrosMotor, 'categorias'> = {
  tsd: 0.085, sm: 1621, fcmoMaior: 0.78836, fcmoMenor: 0.76235, fcp: 0.935, fcgp: 1.33, umbral: 6, f1: 0.057, f3: 0.114,
  psc: [[2020, 139.9], [2025, 159.09], [2030, 180.14], [2050, 304.57]],
};
const PAR: ParametrosMotor = { ...PAR0_REFERENCIA, categorias: Object.fromEntries(casos.categorias_fc) };

const R_TOL = 1;
const TIR_TOL = 0.0001;

interface AltEsperada {
  alt: string;
  nome: string;
  vpl_social: number;
  tir_social: number | null;
  vac_social: number;
  cae_social: number;
  bc: number | null;
  cae_por_beneficiario: number | null;
  vp_beneficios: number;
  vp_residual_beneficios: number;
  vpl_privado: number;
  ranking: number;
  fluxo_social_liquido: number[];
}

for (const nome of ['protasio', 'rodovia'] as const) {
  describe(`caso de referência: ${nome}`, () => {
    const R = calc(normalizarCaso(structuredClone(casos[nome])), PAR);
    const e = esperados[nome];

    it('recomenda a mesma alternativa', () => {
      expect(R.rec?.a).toBe(e.alternativa_recomendada);
    });

    for (const ea of e.alternativas as AltEsperada[]) {
      describe(ea.alt, () => {
        const o = R.alts.find((x) => x.a === ea.alt)!;
        it('nome e ranking', () => {
          expect(o.nome).toBe(ea.nome);
          expect(o.rank).toBe(ea.ranking);
        });
        it('VPL, VAC, CAE e valores presentes (R$ 1)', () => {
          expect(Math.abs(o.vpl - ea.vpl_social)).toBeLessThanOrEqual(R_TOL);
          expect(Math.abs(o.vac - ea.vac_social)).toBeLessThanOrEqual(R_TOL);
          expect(Math.abs(o.cae - ea.cae_social)).toBeLessThanOrEqual(R_TOL);
          // vp_beneficios da referência = VP total dos benefícios, incluindo o valor residual (vpbt)
          expect(Math.abs(o.vpbt - ea.vp_beneficios)).toBeLessThanOrEqual(R_TOL);
          expect(Math.abs(o.vpvr - ea.vp_residual_beneficios)).toBeLessThanOrEqual(R_TOL);
          expect(Math.abs(o.vplp - ea.vpl_privado)).toBeLessThanOrEqual(R_TOL);
          if (ea.cae_por_beneficiario != null) expect(Math.abs(o.caeb! - ea.cae_por_beneficiario)).toBeLessThanOrEqual(R_TOL);
        });
        it('TIR social (0,0001) e B/C', () => {
          if (ea.tir_social == null) expect(o.tir).toBeNull();
          else expect(Math.abs(o.tir! - ea.tir_social)).toBeLessThanOrEqual(TIR_TOL);
          if (ea.bc != null) expect(o.bc!).toBeCloseTo(ea.bc, 3);
        });
        it('fluxo social líquido ano a ano (R$ 1)', () => {
          expect(o.net).toHaveLength(ea.fluxo_social_liquido.length);
          o.net.forEach((v, i) => expect(Math.abs(v - ea.fluxo_social_liquido[i]!)).toBeLessThanOrEqual(R_TOL));
        });
      });
    }

    it('semáforo e alertas não OK iguais à referência', () => {
      expect(R.sem).toEqual(e.semaforo_alertas);
      const naoOk = R.alerts.filter((a) => a.st !== 'OK').map((a) => ({ n: a.id, teste: a.txt, resultado: a.st }));
      expect(naoOk).toEqual(e.alertas_nao_ok);
      expect(R.alerts).toHaveLength(19);
    });
  });
}

describe('valores-chave da especificação', () => {
  const p = calc(normalizarCaso(structuredClone(casos.protasio)), PAR);
  const r = calc(normalizarCaso(structuredClone(casos.rodovia)), PAR);
  const A = (R: typeof p, a: string) => R.alts.find((x) => x.a === a)!;

  it('Protásio A1: VPL social R$ 1.669.054,52 e TIR 20,58%', () => {
    expect(Math.abs(A(p, 'A1').vpl - 1669054.52)).toBeLessThanOrEqual(R_TOL);
    expect(Math.abs(A(p, 'A1').tir! - 0.2058)).toBeLessThanOrEqual(TIR_TOL);
  });
  it('Protásio A2 = R$ 1.121.335,31 e A3 = R$ 1.501.673,45', () => {
    expect(Math.abs(A(p, 'A2').vpl - 1121335.31)).toBeLessThanOrEqual(R_TOL);
    expect(Math.abs(A(p, 'A3').vpl - 1501673.45)).toBeLessThanOrEqual(R_TOL);
  });
  it('Rodovia A2: VPL R$ 11.221.575,33 e TIR 15,83%', () => {
    expect(Math.abs(A(r, 'A2').vpl - 11221575.33)).toBeLessThanOrEqual(R_TOL);
    expect(Math.abs(A(r, 'A2').tir! - 0.1583)).toBeLessThanOrEqual(TIR_TOL);
  });
});

describe('irr', () => {
  it('fluxo simples', () => {
    expect(irr([-100, 110])!).toBeCloseTo(0.1, 6);
  });
  it('sem troca de sinal não tem TIR', () => {
    expect(irr([100, 100])).toBeNull();
    expect(irr([0, 0])).toBeNull();
  });
});
