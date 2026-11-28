// Linhas da exportação do Banco de Projetos (.xlsx e .csv), com cabeçalhos em português.

import { NOME_PORTE, type Porte } from './porte';
import { NOME_SEMAFORO, type Semaforo } from './semaforo';
import { NOME_STATUS, type Status } from './status';

export interface ProjetoParaExportar {
  id: string;
  nome: string;
  orgao: string;
  eixo: string | null;
  regioes_funcionais: string[];
  municipios: string[];
  origem_recurso: string[];
  codigo_origem: string | null;
  valor_estimado: number | null;
  porte: Porte | null;
  status: Status;
  semaforo_atual: Semaforo | null;
  nota_ponderada_atual: number | null;
  custeio_anual_estimado: number | null;
  potencial_ppp: boolean | null;
  teste_retroativo: boolean;
  criado_em: string;
}

export type LinhaExportacao = Record<string, string | number | null>;

export function linhasExportacao(
  projetos: ProjetoParaExportar[],
  diasNaEtapa: (id: string) => number | null,
): LinhaExportacao[] {
  return projetos.map((p) => ({
    'ID': p.id,
    'Projeto': p.nome,
    'Órgão': p.orgao,
    'Eixo': p.eixo ?? '',
    'Regiões funcionais': p.regioes_funcionais.join(', '),
    'Municípios': p.municipios.join(', '),
    'Origem dos recursos': p.origem_recurso.join(', '),
    'Código de origem': p.codigo_origem ?? '',
    'Valor estimado (R$)': p.valor_estimado,
    'Porte': p.porte ? NOME_PORTE[p.porte] : '',
    'Status': NOME_STATUS[p.status],
    'Dias na etapa': diasNaEtapa(p.id),
    'Semáforo': p.semaforo_atual ? NOME_SEMAFORO[p.semaforo_atual] : '',
    'Nota ponderada': p.semaforo_atual === 'vermelho' ? null : p.nota_ponderada_atual,
    'Custeio anual (R$)': p.custeio_anual_estimado,
    'Potencial de PPP': p.potencial_ppp === null ? '' : p.potencial_ppp ? 'Sim' : 'Não',
    'Teste retroativo': p.teste_retroativo ? 'Sim' : 'Não',
    'Cadastrado em': p.criado_em.slice(0, 10),
  }));
}

/** Nome do arquivo: banco-de-projetos-2026-11-28.xlsx */
export function nomeArquivoExportacao(extensao: 'xlsx' | 'csv', hoje: string): string {
  return `banco-de-projetos-${hoje}.${extensao}`;
}
