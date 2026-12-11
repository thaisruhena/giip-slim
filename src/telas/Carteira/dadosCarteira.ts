// Junta os dados do banco no formato das regras de carteira e painel.

import type { DadosPainel } from '../../dados/painel';
import { custeioFuturo, montarProjetoCarteira, type ProjetoCarteira } from '../../dominio/carteira';
import { normalizarFicha } from '../../dominio/fichaPerfil';
import { normalizarProposta } from '../../dominio/proposta';

export interface ProjetoComCusteio extends ProjetoCarteira {
  custeio: Map<number, number>;
}

export function projetosDaCarteira(dados: DadosPainel, ids: Set<string>, anoAtual: number): ProjetoComCusteio[] {
  return dados.projetos
    .filter((p) => ids.has(p.id))
    .map((p) => {
      const versaoFicha = dados.versoes.find((v) => v.projeto_id === p.id && v.fase === 'perfil');
      const versaoProposta = dados.versoes.find((v) => v.projeto_id === p.id && v.fase === 'proposta');
      const ficha = versaoFicha ? normalizarFicha(versaoFicha.conteudo.campos) : null;
      const proposta = versaoProposta ? normalizarProposta(versaoProposta.conteudo) : null;
      const avaliacao = dados.avaliacoes.find((a) => a.projeto_id === p.id)?.resultados ?? null;
      return {
        ...montarProjetoCarteira({
          projeto: p,
          ficha,
          proposta,
          avaliacao: avaliacao
            ? { recomendada: avaliacao.recomendada, alternativas: avaliacao.alternativas.map((a) => ({ alt: a.alt, ivan: a.ivan })) }
            : null,
        }),
        custeio: custeioFuturo(proposta, ficha, anoAtual),
      };
    });
}
