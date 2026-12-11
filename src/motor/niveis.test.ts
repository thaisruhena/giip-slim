import { describe, expect, it } from 'vitest';
import { calc } from './motor';
import { casoDoNivelPequeno, casoParaCalculo, casoVazio, completarCaso, niveisPermitidos, nivelMinimo, resumirResultados } from './niveis';
import { PAR0 } from './parametros';

const PAR = { ...PAR0, categorias: { 'Já a preço social (FC = 1)': 1, Edificações: 0.962 } };

describe('níveis por porte', () => {
  it('o porte define o mínimo e permite os mais completos', () => {
    expect(nivelMinimo('pequeno')).toBe('pequeno');
    expect(nivelMinimo('grande')).toBe('completo');
    expect(niveisPermitidos('pequeno')).toEqual(['pequeno', 'medio', 'completo']);
    expect(niveisPermitidos('medio')).toEqual(['medio', 'completo']);
    expect(niveisPermitidos('grande')).toEqual(['completo']);
    expect(niveisPermitidos(null)).toEqual(['pequeno', 'medio', 'completo']);
  });
});

describe('nível pequeno: custo por beneficiário por ano', () => {
  const base = casoVazio(2026);
  const simples = [
    { nome: 'Reformar', investimento: 1_000_000, catInvestimento: 'Já a preço social (FC = 1)', custeioAnual: null, catCusteio: '', beneficiarios: 100 },
    { nome: 'Construir', investimento: 1_000_000, catInvestimento: 'Edificações', custeioAnual: 50_000, catCusteio: 'Já a preço social (FC = 1)', beneficiarios: 100 },
  ];
  const R = calc(casoDoNivelPequeno(simples, base), PAR);

  it('CAE ÷ beneficiários com a TSD de 8,5% em 10 anos', () => {
    const cae = (1_000_000 * 0.085) / (1 - Math.pow(1.085, -10));
    expect(R.alts[0]!.cae).toBeCloseTo(cae, 6);
    expect(R.alts[0]!.caeb!).toBeCloseTo(cae / 100, 6);
  });
  it('aplica o fator de conversão da categoria e soma o custeio dos anos 1 a 10', () => {
    const a2 = R.alts[1]!;
    const vpCusteio = Array.from({ length: 10 }, (_, i) => 50_000 / Math.pow(1.085, i + 1)).reduce((s, v) => s + v, 0);
    expect(a2.vac).toBeCloseTo(1_000_000 * 0.962 + vpCusteio, 4);
  });
  it('custo-eficiência: o menor CAE fica em 1º', () => {
    expect(R.alts[0]!.rank).toBe(1);
    expect(R.alts[1]!.rank).toBe(2);
  });
  it('alternativa sem nome não entra', () => {
    expect(R.alts[2]!.act).toBe(false);
  });
});

describe('caso salvo e resumo', () => {
  it('completa campos ausentes sem perder justificativas', () => {
    const c = completarCaso({ justificativas: { x: 'y' } }, 2027);
    expect(c.alts).toHaveLength(4);
    expect(c.rod.v1).toHaveLength(4);
    expect(c.param_proj.ano_base).toBe(2027);
    expect(c.justificativas).toEqual({ x: 'y' });
  });
  it('nível médio não usa benefícios e ordena por CAE', () => {
    const c = casoVazio(2026);
    c.beneficios = [{ alt: 'Todas', q0: 1000, unit: 1 }];
    const caso = casoParaCalculo({ nivel: 'medio', caso: c });
    expect(caso.beneficios).toEqual([]);
    expect(caso.param_proj.enfoque).toBe('Custo-eficiência');
  });
  it('resumo só traz alternativas ativas e sem alertas fora do nível completo', () => {
    const c = casoDoNivelPequeno(
      [{ nome: 'A', investimento: 10, catInvestimento: '', custeioAnual: null, catCusteio: '', beneficiarios: 1 }],
      casoVazio(2026),
    );
    const r = resumirResultados('pequeno', calc(c, PAR));
    expect(r.alternativas).toHaveLength(1);
    expect(r.semaforo_alertas).toBeNull();
  });
});
