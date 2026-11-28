import { describe, expect, it } from 'vitest';
import { conferirCronograma, coberturaGarantida, custeioAnualMedio, custeioSobreInvestimento, maturidade } from './calculosProposta';
import { fichaVazia } from './fichaPerfil';
import { CATALOGO, validarComVigentes, validarParametro } from './parametrosEdicao';
import { dimensoesDivergentes, parecerVigentePortao2, proximoPassoPortao2, type ParecerResumo } from './portao2';
import { bloqueioEnvioProposta, completudeProposta, normalizarProposta, propostaAPartirDaFicha } from './proposta';
import type { Notas } from './semaforo';

const notas = (e: number, ec: number, f: number, g: number) =>
  ({ estrategica: e, economica: ec, financeira: f, gerencial: g }) as Notas;

let relogio = 0;
function parecer(tipo: ParecerResumo['tipo'], semaforo: ParecerResumo['semaforo'], versao = 'v2'): ParecerResumo {
  relogio += 1;
  return {
    id: `${tipo}-${relogio}`,
    versao_id: versao,
    portao: 2,
    tipo,
    semaforo,
    autor: tipo === 'revisor' ? 'revisor@x' : 'analista@x',
    criado_em: `2026-11-28T10:00:${String(relogio).padStart(2, '0')}Z`,
  };
}

describe('dupla nota', () => {
  it('diferença de 2 ou mais é divergência', () => {
    expect(dimensoesDivergentes(notas(3, 2, 2, 2), notas(1, 2, 3, 2))).toEqual(['estrategica']);
    expect(dimensoesDivergentes(notas(3, 3, 3, 3), notas(0, 1, 2, 3))).toEqual(['estrategica', 'economica']);
  });
  it('diferença de 1 não é divergência', () => {
    expect(dimensoesDivergentes(notas(3, 2, 2, 2), notas(2, 3, 1, 3))).toEqual([]);
  });
});

describe('próximo passo no Portão 2', () => {
  const base = { versaoId: 'v2', divergencia: null };

  it('sem parecer do analista, aguarda', () => {
    expect(proximoPassoPortao2({ ...base, status: 'analise_p2', porte: 'medio', pareceres: [] }).tipo).toBe(
      'aguardando_parecer_analista',
    );
  });
  it('parecer de outra versão não conta', () => {
    const p = [parecer('analista', 'verde', 'v1')];
    expect(proximoPassoPortao2({ ...base, status: 'analise_p2', porte: 'medio', pareceres: p }).tipo).toBe(
      'aguardando_parecer_analista',
    );
  });
  it('médio verde ou amarelo vai ao CGIP', () => {
    expect(proximoPassoPortao2({ ...base, status: 'analise_p2', porte: 'medio', pareceres: [parecer('analista', 'amarelo')] }).tipo).toBe(
      'enviar_cgip',
    );
  });
  it('grande vai para revisão independente', () => {
    expect(proximoPassoPortao2({ ...base, status: 'analise_p2', porte: 'grande', pareceres: [parecer('analista', 'verde')] }).tipo).toBe(
      'enviar_revisao',
    );
  });
  it('vermelho vai para reformulação', () => {
    expect(proximoPassoPortao2({ ...base, status: 'analise_p2', porte: 'grande', pareceres: [parecer('analista', 'vermelho')] }).tipo).toBe(
      'reformular',
    );
  });
  it('na revisão, aguarda o revisor', () => {
    expect(
      proximoPassoPortao2({ ...base, status: 'revisao_independente', porte: 'grande', pareceres: [parecer('analista', 'verde')] }).tipo,
    ).toBe('aguardando_revisao');
  });
  it('com divergência e sem consenso, exige consenso', () => {
    const p = [parecer('analista', 'verde'), parecer('revisor', 'amarelo')];
    const passo = proximoPassoPortao2({ ...base, status: 'revisao_independente', porte: 'grande', pareceres: p, divergencia: ['economica'] });
    expect(passo).toEqual({ tipo: 'exige_consenso', dimensoes: ['economica'] });
  });
  it('consenso depois da revisão libera e passa a valer', () => {
    const p = [parecer('analista', 'verde'), parecer('revisor', 'amarelo'), parecer('consenso', 'amarelo')];
    expect(
      proximoPassoPortao2({ ...base, status: 'revisao_independente', porte: 'grande', pareceres: p, divergencia: ['economica'] }).tipo,
    ).toBe('enviar_cgip');
    expect(parecerVigentePortao2(p, 'v2')?.tipo).toBe('consenso');
  });
  it('sem divergência, vale o analista', () => {
    const p = [parecer('analista', 'verde'), parecer('revisor', 'amarelo')];
    expect(parecerVigentePortao2(p, 'v2')?.tipo).toBe('analista');
    expect(proximoPassoPortao2({ ...base, status: 'revisao_independente', porte: 'grande', pareceres: p, divergencia: [] }).tipo).toBe(
      'enviar_cgip',
    );
  });
  it('consenso vermelho leva à reformulação', () => {
    const p = [parecer('analista', 'verde'), parecer('revisor', 'vermelho'), parecer('consenso', 'vermelho')];
    expect(
      proximoPassoPortao2({ ...base, status: 'revisao_independente', porte: 'grande', pareceres: p, divergencia: ['gerencial'] }).tipo,
    ).toBe('reformular');
  });
});

function propostaExemplo() {
  const p = normalizarProposta({});
  p.financeira.custoTotal = 20_000_000;
  p.financeira.cronograma = [
    { id: 'a', ano: '2027', valor: 8_000_000 },
    { id: 'b', ano: '2028', valor: 12_000_000 },
  ];
  p.financeira.fontes = [
    { id: 'f1', ano: '2027', fonte: 'Tesouro', valor: 5_000_000, situacao: 'garantida' },
    { id: 'f2', ano: '2028', fonte: 'Funrigs', valor: 15_000_000, situacao: 'prevista' },
  ];
  p.financeira.custeio.linhas = [
    { id: 'c1', natureza: 'Pessoal', valores: [100_000, 100_000, null, null, null, null, null, null, null, null] },
    { id: 'c2', natureza: 'Energia', valores: [50_000, 70_000, null, null, null, null, null, null, null, null] },
  ];
  return p;
}

describe('cálculos automáticos da proposta', () => {
  it('cronograma que bate com o custo não avisa', () => {
    expect(conferirCronograma(propostaExemplo())).toEqual({ soma: 20_000_000, diferenca: 0, aviso: false });
  });
  it('diferença acima de 5% avisa', () => {
    const p = propostaExemplo();
    p.financeira.cronograma[1]!.valor = 13_100_000; // soma 21,1 mi: 5,5% acima
    expect(conferirCronograma(p).aviso).toBe(true);
  });
  it('diferença de exatamente 5% não avisa', () => {
    const p = propostaExemplo();
    p.financeira.cronograma[1]!.valor = 13_000_000; // 21 mi: 5%
    expect(conferirCronograma(p).aviso).toBe(false);
  });
  it('cobertura por fontes garantidas', () => {
    expect(coberturaGarantida(propostaExemplo())).toBe(0.25);
  });
  it('custeio anual médio dos anos preenchidos e razão sobre o investimento', () => {
    expect(custeioAnualMedio(propostaExemplo())).toBe(160_000); // (150 mil + 170 mil) / 2
    expect(custeioSobreInvestimento(propostaExemplo())).toBe(0.008);
  });
  it('maturidade conta concluídos com anexo e ignora "não se aplica"', () => {
    const p = propostaExemplo();
    p.gerencial.estudos = {
      estudo_viabilidade: 'concluido',
      projeto_basico: 'concluido',
      projeto_executivo: 'em_andamento',
      licenca_ambiental: 'nao_se_aplica',
      terreno: 'concluido',
      outros: 'nao_se_aplica',
    };
    // 4 aplicáveis; concluídos com anexo: viabilidade e terreno (projeto básico sem anexo)
    expect(maturidade(p, new Set(['estudo_viabilidade', 'terreno']))).toBe(0.5);
  });
  it('sem custo total, os percentuais ficam vazios e o envio é bloqueado', () => {
    const p = normalizarProposta({});
    expect(coberturaGarantida(p)).toBeNull();
    expect(bloqueioEnvioProposta(p)).toMatch(/custo total/);
    expect(bloqueioEnvioProposta(propostaExemplo())).toBeNull();
  });
});

describe('proposta a partir da ficha', () => {
  it('copia problema, público, alternativas, custo e checklist', () => {
    const f = fichaVazia();
    f.problema.texto = 'Diagnóstico';
    f.publico = { descricao: 'Alunos', quantidade: 500, unidade: 'alunos' };
    f.alternativas = [{ id: 'x', nome: 'Não fazer', descricao: '', custo: 0, tipo: 'nao_fazer' }];
    f.custo.valor = 30_000_000;
    f.estudos.itens.terreno = 'concluido';
    const p = propostaAPartirDaFicha(f);
    expect(p.estrategica.diagnostico).toBe('Diagnóstico');
    expect(p.estrategica.populacoes.objetivo.quantidade).toBe(500);
    expect(p.economica.alternativas[0]?.id).toBe('x');
    expect(p.financeira.custoTotal).toBe(30_000_000);
    expect(p.gerencial.estudos.terreno).toBe('concluido');
  });
  it('completude lista itens das 4 dimensões', () => {
    const itens = completudeProposta(normalizarProposta({}));
    expect(new Set(itens.map((i) => i.dimensao))).toEqual(new Set(['estrategica', 'economica', 'financeira', 'gerencial']));
    expect(itens.every((i) => !i.ok)).toBe(true);
  });
  it('defaults não são compartilhados entre propostas', () => {
    const a = normalizarProposta({});
    a.financeira.cronograma.push({ id: 'z', ano: '2027', valor: 1 });
    expect(normalizarProposta({}).financeira.cronograma).toEqual([]);
  });
});

describe('parâmetros', () => {
  it('todo parâmetro do seed está no catálogo', () => {
    const doSeed = [
      'corte_pequeno_medio', 'corte_medio_grande', 'aviso_fronteira_porte', 'pesos_dimensoes', 'taxa_social_desconto',
      'salario_minimo', 'fc_mo_maior_qualificacao_sul', 'fc_mo_menor_qualificacao_sul', 'fc_padrao', 'fc_gasto_publico',
      'umbral_risco_desastre', 'tir_faixas', 'preco_social_carbono', 'fatores_conversao_categorias', 'orgaos',
      'fontes_recurso', 'eixos', 'regioes_funcionais',
    ];
    expect(CATALOGO.map((d) => d.chave).sort()).toEqual(doSeed.sort());
  });
  it('pesos devem somar 100%', () => {
    expect(validarParametro('pesos', { estrategica: 0.3, economica: 0.3, financeira: 0.25, gerencial: 0.15 })).toBeNull();
    expect(validarParametro('pesos', { estrategica: 0.3, economica: 0.3, financeira: 0.3, gerencial: 0.15 })).toMatch(/105%/);
  });
  it('percentual entre 0 e 1', () => {
    expect(validarParametro('percentual', 0.085)).toBeNull();
    expect(validarParametro('percentual', 8.5)).toMatch(/entre 0% e 100%/);
  });
  it('lista sem vazios nem repetidos', () => {
    expect(validarParametro('lista', ['DAER', 'SOP'])).toBeNull();
    expect(validarParametro('lista', ['DAER', 'daer'])).toMatch(/repetidos/);
    expect(validarParametro('lista', ['DAER', ' '])).toMatch(/vazios/);
  });
  it('série do carbono em ordem', () => {
    expect(validarParametro('serieCarbono', [[2020, 139.9], [2025, 159.09]])).toBeNull();
    expect(validarParametro('serieCarbono', [[2025, 1], [2020, 2]])).toMatch(/crescente/);
  });
  it('faixas da TIR', () => {
    expect(validarParametro('faixasTir', { inviavel_abaixo: 0.057, viavel_acima: 0.114 })).toBeNull();
    expect(validarParametro('faixasTir', { inviavel_abaixo: 0.2, viavel_acima: 0.1 })).toMatch(/menor/);
  });
  it('cortes coerentes entre si', () => {
    const vigentes = { corte_pequeno_medio: 10_000_000, corte_medio_grande: 100_000_000 };
    expect(validarComVigentes('corte_pequeno_medio', 150_000_000, vigentes)).toMatch(/menor/);
    expect(validarComVigentes('corte_pequeno_medio', 12_000_000, vigentes)).toBeNull();
  });
});

describe('resumo do valor dos parâmetros', async () => {
  const { resumoValor } = await import('./parametrosEdicao');
  it('formata por tipo', () => {
    expect(resumoValor('moeda', 10000000)).toBe('R$ 10.000.000');
    expect(resumoValor('percentual', 0.085)).toBe('8,5%');
    expect(resumoValor('pesos', { estrategica: 0.3, economica: 0.3, financeira: 0.25, gerencial: 0.15 })).toBe('E 30% · Ec 30% · F 25% · G 15%');
    expect(resumoValor('lista', [])).toBe('(vazia)');
  });
});
