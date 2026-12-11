// Primeira avaliação de um projeto: começa com o que já existe na ficha e na proposta.

import type { FichaPerfil } from '../dominio/fichaPerfil';
import type { Proposta } from '../dominio/proposta';
import { casoVazio, type AlternativaSimples, type EntradasAvaliacao, type Nivel } from './niveis';
import type { Caso } from './tipos';

const CATEGORIA_PADRAO = 'Outros bens e serviços (fator de conversão padrão)';

export function entradasIniciais(
  nivel: Nivel,
  anoBase: number,
  ficha: FichaPerfil | null,
  proposta: Proposta | null,
): EntradasAvaliacao {
  const caso: Caso = casoVazio(anoBase);

  // Alternativas: da proposta (detalhadas) ou da ficha; no máximo 4 (A1 a A4)
  const alternativas = (proposta?.economica.alternativas.length ? proposta.economica.alternativas : ficha?.alternativas ?? [])
    .filter((a) => a.nome.trim())
    .slice(0, 4);
  const beneficiarios = proposta?.estrategica.populacoes.objetivo.quantidade ?? ficha?.publico.quantidade ?? null;
  caso.alts = [0, 1, 2, 3].map((i) => {
    const a = alternativas[i];
    if (!a) return {};
    const extra = a as { tamanho?: string; tecnologia?: string; localizacao?: string; descricao?: string };
    return {
      nome: a.nome,
      desc: extra.descricao ?? '',
      tamanho: extra.tamanho ?? '',
      tecnologia: extra.tecnologia ?? '',
      local: extra.localizacao ?? '',
      benef: beneficiarios,
      viavel: 'Sim',
    };
  });

  // Contexto para os alertas
  caso.proj.problema = proposta?.estrategica.diagnostico || ficha?.problema.texto || '';
  if (proposta) {
    const { causas, meios, acoes } = proposta.estrategica.arvore;
    caso.proj.arvore = {
      efeitos: proposta.estrategica.arvore.efeitos.map((t) => ({ t, subs: [] })),
      causas: causas.map((t, i) => ({ t, o: meios[i] ?? '', acao: acoes[i] ?? '', subs: [] })),
    };
    const pop = proposta.estrategica.populacoes;
    caso.pop = { unidade: '', ref: pop.referencia.quantidade, afetada: pop.afetada.quantidade, objetivo: pop.objetivo.quantidade };
    caso.expost = proposta.estrategica.indicadores
      .filter((i) => i.nome.trim())
      .map((i) => [i.nome, 'Resultado', '', i.linhaBase || null, null, i.meta || null, i.ano ? Number(i.ano) : null, '', '', '']);
  }

  // Nível pequeno: investimento e custeio da ficha (ou da proposta) em cada alternativa
  const custeio = ficha?.custeio.valorAnual ?? null;
  const simples: AlternativaSimples[] = [0, 1, 2, 3].map((i) => {
    const a = alternativas[i];
    return {
      nome: a?.nome ?? '',
      investimento: a?.custo ?? null,
      catInvestimento: CATEGORIA_PADRAO,
      custeioAnual: a && a.tipo !== 'nao_fazer' ? custeio : null,
      catCusteio: CATEGORIA_PADRAO,
      beneficiarios: a ? beneficiarios : null,
    };
  });

  // Níveis médio e completo: um item de investimento por alternativa, para começar
  caso.custos = alternativas
    .map((a, i) => ({ a, alt: (['A1', 'A2', 'A3', 'A4'] as const)[i]! }))
    .filter(({ a }) => (a.custo ?? 0) > 0)
    .map(({ a, alt }) => ({ alt, item: 'Investimento', tipo: 'Investimento', cat: CATEGORIA_PADRAO, valor: a.custo, ini: anoBase }));

  return { nivel, simples, caso };
}
