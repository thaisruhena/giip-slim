import { describe, expect, it } from 'vitest';
import { fichaVazia, lerListaTexto, normalizarFicha, type FichaPerfil } from './fichaPerfil';
import {
  alertaProblema,
  camposFaltando,
  pendenciasFicha,
  pendenciasIdentificacao,
  resumoPendencias,
} from './validacoesFicha';

function fichaCompleta(): FichaPerfil {
  const f = fichaVazia();
  f.problema = {
    texto: 'Tempo médio de deslocamento de 95 minutos entre os municípios da região em 2025, segundo o DAER.',
    indicador: 'Tempo médio de deslocamento',
    valorBase: '95 min',
    anoBase: '2025',
  };
  f.publico = { descricao: 'Moradores da região', quantidade: 120000, unidade: 'pessoas' };
  f.ppa = { programaCodigo: '1234', programaNome: 'Infraestrutura', acaoCodigo: '5678', acaoNome: 'Rodovias' };
  f.objetivo = { texto: 'Reduzir o tempo de deslocamento', indicador: 'Tempo médio', meta: '60 min', anoMeta: '2029' };
  f.ppp = { potencial: false, justificativa: 'Baixo retorno tarifário' };
  f.alternativas = [
    { id: 'a', nome: 'Não fazer', descricao: '', custo: 0, tipo: 'nao_fazer' },
    { id: 'b', nome: 'Restaurar pista', descricao: '', custo: 5_000_000, tipo: 'normal' },
    { id: 'c', nome: 'Duplicar', descricao: '', custo: 40_000_000, tipo: 'normal' },
  ];
  f.preferida = { id: 'b', motivo: 'Menor custo por beneficiário' };
  f.custo = { valor: 5_000_000, ano: '2026', base: 'Orçamento SINAPI' };
  f.fontes = { lista: ['Funrigs'], observacao: '' };
  f.custeio = { valorAnual: 150_000, composicao: 'Manutenção', justificativaZero: '' };
  f.responsavel = { nome: 'Fulana', cargo: 'Diretora', contato: 'fulana@exemplo.gov.br' };
  f.estudos.itens = {
    estudo_viabilidade: 'concluido',
    projeto_basico: 'em_andamento',
    projeto_executivo: 'nao_iniciado',
    licenca_ambiental: 'nao_se_aplica',
    terreno: 'concluido',
    outros: 'nao_se_aplica',
  };
  return f;
}

describe('pendenciasFicha', () => {
  it('ficha completa não tem pendências', () => {
    expect(pendenciasFicha(fichaCompleta())).toEqual([]);
  });

  it('ficha vazia tem os 12 campos pendentes', () => {
    expect(camposFaltando(pendenciasFicha(fichaVazia()))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('1: problema com menos de 50 caracteres', () => {
    const f = fichaCompleta();
    f.problema.texto = 'Curto demais';
    expect(camposFaltando(pendenciasFicha(f))).toEqual([1]);
  });

  it('2: quantidade precisa ser maior que zero', () => {
    const f = fichaCompleta();
    f.publico.quantidade = 0;
    expect(camposFaltando(pendenciasFicha(f))).toEqual([2]);
  });

  it('4: meta e ano da meta obrigatórios', () => {
    const f = fichaCompleta();
    f.objetivo.anoMeta = '';
    expect(camposFaltando(pendenciasFicha(f))).toEqual([4]);
    f.objetivo.anoMeta = '29';
    expect(pendenciasFicha(f)[0]?.mensagem).toMatch(/4 dígitos/);
  });

  it('5: escolher sim ou não', () => {
    const f = fichaCompleta();
    f.ppp.potencial = null;
    expect(camposFaltando(pendenciasFicha(f))).toEqual([5]);
  });

  it('6: mínimo de 3 alternativas, uma "não fazer" ou "fazer menos"', () => {
    const f = fichaCompleta();
    f.alternativas = f.alternativas.map((a) => ({ ...a, tipo: 'normal' as const }));
    expect(camposFaltando(pendenciasFicha(f))).toEqual([6]);

    const g = fichaCompleta();
    g.alternativas = g.alternativas.slice(0, 2);
    expect(camposFaltando(pendenciasFicha(g))).toEqual([6]);
  });

  it('6: "fazer menos" também vale', () => {
    const f = fichaCompleta();
    f.alternativas[0]!.tipo = 'fazer_menos';
    expect(pendenciasFicha(f)).toEqual([]);
  });

  it('7: preferida precisa estar entre as alternativas', () => {
    const f = fichaCompleta();
    f.preferida.id = 'inexistente';
    expect(camposFaltando(pendenciasFicha(f))).toEqual([7]);
  });

  it('8: custo maior que zero', () => {
    const f = fichaCompleta();
    f.custo.valor = null;
    expect(camposFaltando(pendenciasFicha(f))).toEqual([8]);
  });

  it('9: ao menos uma fonte', () => {
    const f = fichaCompleta();
    f.fontes.lista = [];
    expect(camposFaltando(pendenciasFicha(f))).toEqual([9]);
  });

  it('10: custeio zero só com justificativa', () => {
    const f = fichaCompleta();
    f.custeio.valorAnual = 0;
    expect(camposFaltando(pendenciasFicha(f))).toEqual([10]);
    f.custeio.justificativaZero = 'Operação pelo concessionário';
    expect(pendenciasFicha(f)).toEqual([]);
  });

  it('11: nome e contato do responsável', () => {
    const f = fichaCompleta();
    f.responsavel.contato = ' ';
    expect(camposFaltando(pendenciasFicha(f))).toEqual([11]);
  });

  it('12: todos os itens com situação', () => {
    const f = fichaCompleta();
    f.estudos.itens.terreno = null;
    expect(camposFaltando(pendenciasFicha(f))).toEqual([12]);
  });
});

describe('alertaProblema', () => {
  it.each(['Falta de escola no bairro', 'falta de leitos', 'Construção de ponte', 'CONSTRUCAO DE ESTRADA', '  Construção de hospital'])(
    'alerta para "%s"',
    (texto) => {
      expect(alertaProblema(texto)).not.toBeNull();
    },
  );
  it('não alerta para um problema bem descrito', () => {
    expect(alertaProblema('Tempo médio de deslocamento de 95 minutos')).toBeNull();
    expect(alertaProblema('A faltante oferta…')).toBeNull();
  });
});

describe('identificação e resumo', () => {
  it('nome e órgão obrigatórios', () => {
    const id = { nome: '', orgao: '', eixo: '', regioesFuncionais: [], municipios: [], origemRecurso: [], codigoOrigem: '' };
    expect(pendenciasIdentificacao(id)).toHaveLength(2);
  });
  it('resumo em português', () => {
    expect(resumoPendencias([])).toBe('Ficha completa: pronta para enviar ao Portão 1.');
    expect(resumoPendencias([{ campo: 3, mensagem: '' }])).toBe('Falta 1 campo de 12.');
    expect(resumoPendencias(pendenciasFicha(fichaVazia()))).toBe('Faltam 12 campos de 12.');
  });
});

describe('normalizarFicha', () => {
  it('rascunho vazio vira ficha vazia', () => {
    expect(normalizarFicha({})).toEqual(fichaVazia());
    expect(normalizarFicha(null)).toEqual(fichaVazia());
  });
  it('mantém o que veio certo e conserta o que veio errado', () => {
    const f = normalizarFicha({ publico: { descricao: 'Alunos', quantidade: 'muitos', unidade: 'alunos' } });
    expect(f.publico).toEqual({ descricao: 'Alunos', quantidade: null, unidade: 'alunos' });
  });
});

describe('lerListaTexto', () => {
  it('separa por vírgula, ponto e vírgula ou linha e tira repetidos', () => {
    expect(lerListaTexto('Porto Alegre, Canoas ;  Gravataí\nCanoas')).toEqual(['Porto Alegre', 'Canoas', 'Gravataí']);
  });
});
