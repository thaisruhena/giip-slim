import { describe, expect, it } from 'vitest';
import { linhasExportacao, nomeArquivoExportacao, type ProjetoParaExportar } from './exportacao';

const projeto: ProjetoParaExportar = {
  id: 'abc',
  nome: 'Ponte do Rio X',
  orgao: 'DAER',
  eixo: null,
  regioes_funcionais: ['RF1', 'RF2'],
  municipios: [],
  origem_recurso: ['Funrigs'],
  codigo_origem: '123',
  valor_estimado: 12_500_000,
  porte: 'medio',
  status: 'analise_p1',
  semaforo_atual: 'vermelho',
  nota_ponderada_atual: 40,
  custeio_anual_estimado: 0,
  potencial_ppp: false,
  teste_retroativo: false,
  criado_em: '2026-11-28T15:00:00Z',
};

describe('linhasExportacao', () => {
  it('cabeçalhos e valores em português', () => {
    const [linha] = linhasExportacao([projeto], () => 3);
    expect(linha).toMatchObject({
      'Projeto': 'Ponte do Rio X',
      'Regiões funcionais': 'RF1, RF2',
      'Porte': 'Médio',
      'Status': 'Em análise · Portão 1',
      'Semáforo': 'Vermelho',
      'Dias na etapa': 3,
      'Potencial de PPP': 'Não',
      'Cadastrado em': '2026-11-28',
    });
  });
  it('vermelho não exporta nota ponderada (não entra na ordenação)', () => {
    expect(linhasExportacao([projeto], () => null)[0]?.['Nota ponderada']).toBeNull();
  });
  it('nome do arquivo', () => {
    expect(nomeArquivoExportacao('csv', '2026-11-28')).toBe('banco-de-projetos-2026-11-28.csv');
  });
});
