// Régua de notas 0 a 3 (especificação, seção "Régua de notas 0 a 3").
// Primeira versão dos exemplos, a calibrar no teste do Funrigs.

import type { Dimensao, Nota } from './semaforo';

export const REGUA_GERAL: Record<Nota, string> = {
  0: 'Sem resposta ou sem evidência',
  1: 'Resposta genérica, sem dados',
  2: 'Resposta com evidência, com lacunas que se resolvem na próxima fase',
  3: 'Resposta completa e verificável',
};

export const REGUA_POR_DIMENSAO: Record<Dimensao, Record<Nota, string>> = {
  estrategica: {
    0: 'Problema não descrito ou descrito como falta da obra',
    1: 'Problema descrito sem números; vínculo ao PPA só citado',
    2: 'Linha de base com dado, mas sem fonte ou desatualizada; indicador sem meta',
    3: 'Linha de base com fonte e ano; programa e ação do PPA; indicador com meta e prazo',
  },
  economica: {
    0: 'Uma única alternativa, ou nenhuma',
    1: 'Alternativas citadas sem custo',
    2: '3 alternativas com custo, sem comparação de resultado',
    3: '3 ou mais alternativas, incluindo não fazer, comparadas por custo por beneficiário ou ACB conforme o porte',
  },
  financeira: {
    0: 'Sem custo ou sem fonte',
    1: 'Custo global sem cronograma; custeio não estimado',
    2: 'Cronograma e fonte provável; custeio estimado sem detalhe',
    3: 'Cronograma anual, fontes por ano com situação, custeio detalhado e reserva',
  },
  gerencial: {
    0: 'Sem responsável',
    1: 'Responsável nomeado; estágio dos estudos desconhecido',
    2: 'Projeto básico em andamento; licenças e terreno mapeados, com pendências',
    3: 'Projeto básico ou executivo concluído; licenças e terreno resolvidos; modalidade definida; plano de monitoramento',
  },
};
