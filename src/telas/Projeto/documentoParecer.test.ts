import { describe, expect, it } from 'vitest';
import type { Condicao, Parecer, Projeto, Versao } from '../../dados/projetos';
import { gerarBlobParecer } from './documentoParecer';

const projeto = {
  id: 'p1', nome: 'Ponte sobre o Rio Taquari', orgao: 'DAER', eixo: 'Logística', regioes_funcionais: [], municipios: [],
  origem_recurso: [], codigo_origem: '123', valor_estimado: 150_000_000, porte: 'grande', status: 'aguardando_cgip',
  semaforo_atual: 'amarelo', nota_ponderada_atual: 66.67, custeio_anual_estimado: 300_000, potencial_ppp: false,
  teste_retroativo: false, rascunho_perfil: {}, rascunho_proposta: {}, criado_por: 'a@x', criado_em: '2026-11-28T12:00:00Z',
  atualizado_em: '2026-11-28T12:00:00Z',
} as Projeto;

const parecer = {
  id: 'pa1', projeto_id: 'p1', versao_id: 'v1', portao: 2, tipo: 'consenso', preliminar_fin_ger: false,
  nota_estrategica: 3, nota_economica: 1, nota_financeira: 2, nota_gerencial: 2,
  just_estrategica: 'Linha de base com fonte e ano.', just_economica: 'Alternativas sem comparação — ação necessária.',
  just_financeira: 'Cronograma e fontes previstas.', just_gerencial: 'Projeto básico em andamento.',
  semaforo: 'amarelo', nota_ponderada: 66.67, pesos_usados: { estrategica: 0.3, economica: 0.3, financeira: 0.25, gerencial: 0.15 },
  pdf_caminho: null, autor: 'analista@x', criado_em: '2026-11-28T15:00:00Z',
} as Parecer;

const versao = { id: 'v1', projeto_id: 'p1', fase: 'proposta', numero: 1, conteudo: {}, enviada_por: 'a@x', enviada_em: '2026-11-27T10:00:00Z' } as unknown as Versao;

const condicoes = [
  { id: 'c1', parecer_id: 'pa1', projeto_id: 'p1', descricao: 'Apresentar comparação de custo por beneficiário', dimensao: 'economica',
    prazo: '2027-03-31', responsavel: 'Fulana (DAER)', situacao: 'aberta', evidencia: null, criado_por: 'a@x', criado_em: '', atualizado_por: null, atualizado_em: null },
] as Condicao[];

describe('PDF do parecer', () => {
  it('gera um PDF com os dados do parecer', async () => {
    const blob = await gerarBlobParecer({ projeto, parecer, versao, condicoes, geradoEm: '2026-11-28T18:00:00Z' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(2000);
  }, 30_000);
});
