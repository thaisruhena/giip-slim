import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { converterPlanilha, lerCsv } from './importacao';

// O arquivo do roteiro de teste da Etapa 4: 5 projetos fictícios válidos e 1 linha com erros de propósito.
describe('modelos/teste-5-projetos-ficticios.csv', () => {
  const linhas = lerCsv(readFileSync(new URL('../../modelos/teste-5-projetos-ficticios.csv', import.meta.url), 'utf-8'));
  const r = converterPlanilha(linhas, {
    orgaos: ['CM', 'DAER', 'PORTOS', 'SDR', 'SEAPI', 'SEDAC', 'SEDES', 'SEDUC', 'SEDUR', 'SEFAZ', 'SEHAB', 'SELT', 'SERG', 'SES', 'SOP', 'SPGG', 'SSP', 'UERGS'],
    regioes: ['RF1', 'RF2', 'RF3', 'RF4', 'RF5', 'RF6', 'RF7', 'RF8', 'RF9'],
    fontes: ['Tesouro', 'Funrigs'],
    codigosExistentes: new Set(),
  });
  it('5 prontos para importar e 1 com erro', () => {
    expect(r.filter((x) => x.projeto).map((x) => x.codigoOrigem)).toEqual(['TESTE-01', 'TESTE-02', 'TESTE-03', 'TESTE-04', 'TESTE-05']);
    const erro = r.find((x) => x.codigoOrigem === 'TESTE-ERRO')!;
    expect(erro.erros.length).toBeGreaterThanOrEqual(4);
  });
  it('portes variados: pequeno, médio e grande', () => {
    const valores = r.filter((x) => x.projeto).map((x) => x.projeto!.valorEstimado);
    expect(valores).toEqual([2400000, 38000000, 160000000, 650000, 9600000]);
  });
});
