import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLUNAS_MODELO, converterPlanilha, lerCsv, type LinhaPlanilha } from './importacao';
import { pendenciasFicha } from './validacoesFicha';

const ctx = {
  orgaos: ['DAER', 'SEDUC', 'SES'],
  regioes: ['RF1', 'RF2', 'RF3'],
  fontes: ['Tesouro', 'Funrigs'],
  codigosExistentes: new Set(['ja-existe']),
};

const modelo = readFileSync(new URL('../../modelos/importacao-funrigs.csv', import.meta.url), 'utf-8');

describe('leitura do CSV', () => {
  it('lê o modelo oficial com as 40 colunas e o separador ";"', () => {
    const linhas = lerCsv(modelo);
    expect(linhas).toHaveLength(1);
    expect(Object.keys(linhas[0]!)).toEqual([...COLUNAS_MODELO]);
    expect(linhas[0]!.c8_custo_investimento).toBe('1.200.000');
  });
  it('aspas, aspas duplas e ";" dentro de aspas', () => {
    const l = lerCsv('a;b\n"x;y";"diz ""oi"""\n');
    expect(l).toEqual([{ a: 'x;y', b: 'diz "oi"' }]);
  });
});

function linha(extra: Partial<LinhaPlanilha> = {}): LinhaPlanilha {
  const base = Object.fromEntries(COLUNAS_MODELO.map((c) => [c, ''])) as LinhaPlanilha;
  return { ...base, codigo_origem: 'F-1', nome: 'Ponte', orgao: 'daer', ...extra };
}

describe('conversão e erros por linha', () => {
  it('a linha de exemplo do modelo é recusada', () => {
    const [r] = converterPlanilha(lerCsv(modelo), ctx);
    expect(r!.erros[0]).toMatch(/linha de exemplo/);
    expect(r!.projeto).toBeNull();
    expect(r!.linha).toBe(2);
  });

  it('campos vazios continuam vazios (o teste mede a falta de resposta)', () => {
    const [r] = converterPlanilha([linha()], ctx);
    expect(r!.erros).toEqual([]);
    expect(r!.projeto!.identificacao.orgao).toBe('DAER');
    expect(r!.projeto!.valorEstimado).toBeNull();
    expect(pendenciasFicha(r!.projeto!.campos).length).toBeGreaterThan(10);
    expect(r!.avisos.join(' ')).toMatch(/sem porte/i);
  });

  it('converte listas, alternativas, preferida, números e checklist', () => {
    const [r] = converterPlanilha(
      [
        linha({
          regioes_funcionais: 'RF1 | RF3',
          origem_recurso: 'Funrigs',
          c5_ppp: 'Não',
          c6_alternativas: 'Não fazer :: 0 | Reforma :: 420.000 | Obra nova :: 1.200.000',
          c7_alternativa_preferida: 'reforma',
          c8_custo_investimento: '1.200.000',
          c10_custeio_anual: '45000',
          c12_terreno: 'concluido',
          c9_fonte: 'Funrigs | Tesouro',
        }),
      ],
      ctx,
    );
    const p = r!.projeto!;
    expect(r!.erros).toEqual([]);
    expect(p.identificacao.regioesFuncionais).toEqual(['RF1', 'RF3']);
    expect(p.campos.alternativas.map((a) => [a.nome, a.custo, a.tipo])).toEqual([
      ['Não fazer', 0, 'nao_fazer'],
      ['Reforma', 420000, 'normal'],
      ['Obra nova', 1200000, 'normal'],
    ]);
    expect(p.campos.preferida.id).toBe(p.campos.alternativas[1]!.id);
    expect(p.valorEstimado).toBe(1200000);
    expect(p.custeioAnual).toBe(45000);
    expect(p.potencialPpp).toBe(false);
    expect(p.campos.estudos.itens.terreno).toBe('concluido');
    expect(p.campos.fontes.lista).toEqual(['Funrigs', 'Tesouro']);
  });

  it.each([
    [{ orgao: 'XYZ' }, /Órgão "XYZ"/],
    [{ c8_custo_investimento: 'muito' }, /Campo 8.*não é um número/],
    [{ c5_ppp: 'talvez' }, /Campo 5/],
    [{ c6_alternativas: 'A :: 10', c7_alternativa_preferida: 'B' }, /Campo 7/],
    [{ c12_projeto_basico: 'pronto' }, /Campo 12/],
    [{ c4_ano_meta: '30' }, /ano com 4 dígitos/],
    [{ nome: '' }, /Nome do projeto vazio/],
  ] as [Partial<LinhaPlanilha>, RegExp][])('erro: %o', (extra, msg) => {
    const [r] = converterPlanilha([linha(extra)], ctx);
    expect(r!.erros.join(' ')).toMatch(msg);
    expect(r!.projeto).toBeNull();
  });

  it('código de origem repetido no arquivo ou já cadastrado', () => {
    const r = converterPlanilha([linha(), linha({ nome: 'Outra' }), linha({ codigo_origem: 'JA-EXISTE' })], ctx);
    expect(r[0]!.erros).toEqual([]);
    expect(r[1]!.erros.join(' ')).toMatch(/repetido \(linha 2\)/);
    expect(r[2]!.erros.join(' ')).toMatch(/já existe/);
  });

  it('planilha fora do modelo', () => {
    const r = converterPlanilha([{ nome: 'X', orgao: 'DAER' }], ctx);
    expect(r[0]!.erros[0]).toMatch(/não segue o modelo/);
  });

  it('fonte e região fora da lista viram aviso, não erro', () => {
    const [r] = converterPlanilha([linha({ regioes_funcionais: 'RF9', origem_recurso: 'BNDES' })], ctx);
    expect(r!.erros).toEqual([]);
    expect(r!.avisos.join(' ')).toMatch(/RF9/);
    expect(r!.avisos.join(' ')).toMatch(/BNDES/);
  });
});
