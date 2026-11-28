// Catálogo dos parâmetros editáveis na tela Parâmetros: rótulo, grupo, tipo de editor e validação.
// Parâmetros nunca são editados: cada mudança cria uma nova vigência (linha nova em parametros).

export type TipoParametro =
  | 'moeda'
  | 'numero'
  | 'percentual'
  | 'pesos'
  | 'lista'
  | 'faixasTir'
  | 'serieCarbono'
  | 'mapaFatores'
  | 'json';

export type GrupoParametro = 'Porte e carteira' | 'Listas' | 'Motor econômico' | 'Outros';

export interface DefinicaoParametro {
  chave: string;
  rotulo: string;
  tipo: TipoParametro;
  grupo: GrupoParametro;
  ajuda?: string;
}

export const CATALOGO: DefinicaoParametro[] = [
  { chave: 'corte_pequeno_medio', rotulo: 'Corte pequeno / médio', tipo: 'moeda', grupo: 'Porte e carteira', ajuda: 'Até este valor (inclusive), o projeto é pequeno.' },
  { chave: 'corte_medio_grande', rotulo: 'Corte médio / grande', tipo: 'moeda', grupo: 'Porte e carteira', ajuda: 'Até este valor (inclusive), médio; acima, grande.' },
  { chave: 'aviso_fronteira_porte', rotulo: 'Aviso de fronteira de porte', tipo: 'percentual', grupo: 'Porte e carteira', ajuda: 'Distância do corte que mostra "perto do limite de porte".' },
  { chave: 'pesos_dimensoes', rotulo: 'Pesos das dimensões', tipo: 'pesos', grupo: 'Porte e carteira', ajuda: 'Usados na nota ponderada. Devem somar 100%.' },
  { chave: 'orgaos', rotulo: 'Órgãos', tipo: 'lista', grupo: 'Listas' },
  { chave: 'eixos', rotulo: 'Eixos ou setores', tipo: 'lista', grupo: 'Listas', ajuda: 'Enquanto vazia, o eixo é digitado livremente na ficha.' },
  { chave: 'fontes_recurso', rotulo: 'Fontes de recurso', tipo: 'lista', grupo: 'Listas' },
  { chave: 'regioes_funcionais', rotulo: 'Regiões funcionais', tipo: 'lista', grupo: 'Listas' },
  { chave: 'taxa_social_desconto', rotulo: 'Taxa social de desconto', tipo: 'percentual', grupo: 'Motor econômico' },
  { chave: 'salario_minimo', rotulo: 'Salário mínimo', tipo: 'moeda', grupo: 'Motor econômico' },
  { chave: 'fc_padrao', rotulo: 'Fator de conversão padrão', tipo: 'numero', grupo: 'Motor econômico' },
  { chave: 'fc_gasto_publico', rotulo: 'Fator de conversão do gasto público', tipo: 'numero', grupo: 'Motor econômico' },
  { chave: 'fc_mo_maior_qualificacao_sul', rotulo: 'FC mão de obra de maior qualificação (Sul)', tipo: 'numero', grupo: 'Motor econômico' },
  { chave: 'fc_mo_menor_qualificacao_sul', rotulo: 'FC mão de obra de menor qualificação (Sul)', tipo: 'numero', grupo: 'Motor econômico' },
  { chave: 'fatores_conversao_categorias', rotulo: 'Fatores de conversão por categoria', tipo: 'mapaFatores', grupo: 'Motor econômico' },
  { chave: 'tir_faixas', rotulo: 'Faixas da TIR', tipo: 'faixasTir', grupo: 'Motor econômico' },
  { chave: 'preco_social_carbono', rotulo: 'Preço social do carbono (R$/tCO2e)', tipo: 'serieCarbono', grupo: 'Motor econômico' },
  { chave: 'umbral_risco_desastre', rotulo: 'Limite do índice de risco de desastre', tipo: 'numero', grupo: 'Motor econômico' },
];

export function definicao(chave: string): DefinicaoParametro {
  return CATALOGO.find((d) => d.chave === chave) ?? { chave, rotulo: chave, tipo: 'json', grupo: 'Outros' };
}

const DIMENSOES_PESOS = ['estrategica', 'economica', 'financeira', 'gerencial'] as const;

/** Valida um valor novo. Devolve a mensagem de erro (em português) ou null. */
export function validarParametro(tipo: TipoParametro, valor: unknown): string | null {
  const numeroOk = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  switch (tipo) {
    case 'moeda':
    case 'numero':
      if (!numeroOk(valor)) return 'Informe um número.';
      if ((valor as number) < 0) return 'O valor não pode ser negativo.';
      return null;
    case 'percentual':
      if (!numeroOk(valor)) return 'Informe um percentual.';
      if ((valor as number) < 0 || (valor as number) > 1) return 'O percentual deve ficar entre 0% e 100%.';
      return null;
    case 'pesos': {
      if (!valor || typeof valor !== 'object') return 'Informe os quatro pesos.';
      const v = valor as Record<string, unknown>;
      if (!DIMENSOES_PESOS.every((d) => numeroOk(v[d]) && (v[d] as number) >= 0)) return 'Informe os quatro pesos.';
      const total = DIMENSOES_PESOS.reduce((t, d) => t + (v[d] as number), 0);
      if (Math.abs(total - 1) > 0.0001) return `Os pesos devem somar 100% (agora: ${Math.round(total * 1000) / 10}%).`;
      return null;
    }
    case 'lista': {
      if (!Array.isArray(valor)) return 'Informe a lista.';
      if (valor.some((x) => typeof x !== 'string' || !x.trim())) return 'A lista não pode ter itens vazios.';
      const normal = valor.map((x: string) => x.trim().toLowerCase());
      if (new Set(normal).size !== normal.length) return 'A lista tem itens repetidos.';
      return null;
    }
    case 'faixasTir': {
      const v = valor as Record<string, unknown> | null;
      if (!v || !numeroOk(v.inviavel_abaixo) || !numeroOk(v.viavel_acima)) return 'Informe as duas faixas.';
      if ((v.inviavel_abaixo as number) >= (v.viavel_acima as number)) {
        return 'O limite de "inviável abaixo de" deve ser menor que o de "viável acima de".';
      }
      return null;
    }
    case 'serieCarbono': {
      if (!Array.isArray(valor) || valor.length === 0) return 'Informe ao menos um ano.';
      const ok = valor.every(
        (par) => Array.isArray(par) && par.length === 2 && Number.isInteger(par[0]) && numeroOk(par[1]) && par[1] >= 0,
      );
      if (!ok) return 'Cada linha precisa de ano (inteiro) e valor.';
      const anos = valor.map((par: number[]) => par[0]);
      if (anos.some((a, i) => i > 0 && a! <= anos[i - 1]!)) return 'Os anos devem estar em ordem crescente, sem repetir.';
      return null;
    }
    case 'mapaFatores': {
      if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return 'Informe os fatores.';
      const entradas = Object.entries(valor as Record<string, unknown>);
      if (entradas.length === 0) return 'Informe ao menos uma categoria.';
      if (entradas.some(([k, v]) => !k.trim() || !numeroOk(v) || (v as number) < 0)) {
        return 'Cada categoria precisa de nome e fator (número ≥ 0).';
      }
      return null;
    }
    case 'json':
      return valor === undefined ? 'Informe um valor.' : null;
  }
}

/** Confere regras entre parâmetros (ex.: corte pequeno/médio menor que médio/grande). */
export function validarComVigentes(chave: string, valor: unknown, vigentes: Record<string, unknown>): string | null {
  if (chave === 'corte_pequeno_medio' && Number(valor) >= Number(vigentes.corte_medio_grande)) {
    return 'O corte pequeno/médio deve ser menor que o corte médio/grande vigente.';
  }
  if (chave === 'corte_medio_grande' && Number(valor) <= Number(vigentes.corte_pequeno_medio)) {
    return 'O corte médio/grande deve ser maior que o corte pequeno/médio vigente.';
  }
  return null;
}

/** Resumo do valor para a tabela de vigentes. */
export function resumoValor(tipo: TipoParametro, valor: unknown): string {
  const pct = (n: unknown, casas = 1) =>
    `${(Number(n) * 100).toLocaleString('pt-BR', { maximumFractionDigits: casas })}%`;
  switch (tipo) {
    case 'moeda':
      return `R$ ${Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`;
    case 'numero':
      return Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 5 });
    case 'percentual':
      return pct(valor, 2);
    case 'pesos': {
      const v = (valor ?? {}) as Record<string, unknown>;
      return `E ${pct(v.estrategica, 0)} · Ec ${pct(v.economica, 0)} · F ${pct(v.financeira, 0)} · G ${pct(v.gerencial, 0)}`;
    }
    case 'lista':
      return Array.isArray(valor) ? (valor.length ? valor.join(', ') : '(vazia)') : '—';
    case 'faixasTir': {
      const v = (valor ?? {}) as Record<string, unknown>;
      return `inviável abaixo de ${pct(v.inviavel_abaixo)} · viável acima de ${pct(v.viavel_acima)}`;
    }
    case 'serieCarbono':
      return Array.isArray(valor)
        ? valor.map((p: number[]) => `${p[0]}: R$ ${Number(p[1]).toLocaleString('pt-BR')}`).join(' · ')
        : '—';
    case 'mapaFatores':
      return valor && typeof valor === 'object' ? `${Object.keys(valor).length} categorias` : '—';
    case 'json':
      return JSON.stringify(valor);
  }
}
