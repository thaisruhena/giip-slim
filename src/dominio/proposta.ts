// Proposta madura (Portão 2): parte da última ficha-perfil e acrescenta os campos das 4 dimensões
// (especificação, seção "Proposta madura (Portão 2)"). Fica em projetos.rascunho_proposta e é
// congelada em versoes (fase 'proposta') no envio.

import { z } from 'zod';
import { ITENS_ESTUDOS, SITUACOES_ESTUDO, TIPOS_ALTERNATIVA, type FichaPerfil, type ItemEstudo } from './fichaPerfil';

export const SITUACOES_FONTE = ['garantida', 'prevista', 'a_buscar'] as const;
export type SituacaoFonte = (typeof SITUACOES_FONTE)[number];
export const NOME_SITUACAO_FONTE: Record<SituacaoFonte, string> = {
  garantida: 'Garantida',
  prevista: 'Prevista',
  a_buscar: 'A buscar',
};

export const ESTAGIOS_PROJETO = ['estudo_preliminar', 'basico', 'executivo'] as const;
export type EstagioProjeto = (typeof ESTAGIOS_PROJETO)[number];
export const NOME_ESTAGIO: Record<EstagioProjeto, string> = {
  estudo_preliminar: 'Estudo preliminar',
  basico: 'Projeto básico',
  executivo: 'Projeto executivo',
};

export const ANOS_CUSTEIO = 10;

const texto = z.string().catch('');
const numero = z.number().finite().nullable().catch(null);
const listaTexto = z.array(z.string()).catch(() => []);
const id = z.string().catch(() => crypto.randomUUID());
const situacaoEstudo = z.enum(SITUACOES_ESTUDO).nullable().catch(null);
const objeto = <T extends z.ZodRawShape>(forma: T, padrao: () => z.infer<z.ZodObject<T>>) =>
  z.object(forma).catch(padrao);

const populacao = () => ({ descricao: '', quantidade: null });
const esquemaPopulacao = objeto({ descricao: texto, quantidade: numero }, populacao);

export const esquemaProposta = z.object({
  estrategica: objeto(
    {
      diagnostico: texto,
      arvore: objeto(
        { causas: listaTexto, efeitos: listaTexto, meios: listaTexto, acoes: listaTexto },
        () => ({ causas: [], efeitos: [], meios: [], acoes: [] }),
      ),
      populacoes: objeto(
        { referencia: esquemaPopulacao, afetada: esquemaPopulacao, objetivo: esquemaPopulacao },
        () => ({ referencia: populacao(), afetada: populacao(), objetivo: populacao() }),
      ),
      vinculoPpa: texto,
      escopo: texto,
      indicadores: z
        .array(z.object({ id, nome: texto, linhaBase: texto, meta: texto, ano: texto }))
        .catch(() => []),
    },
    () => ({
      diagnostico: '',
      arvore: { causas: [], efeitos: [], meios: [], acoes: [] },
      populacoes: { referencia: populacao(), afetada: populacao(), objetivo: populacao() },
      vinculoPpa: '',
      escopo: '',
      indicadores: [],
    }),
  ),
  economica: objeto(
    {
      alternativas: z
        .array(
          z.object({
            id,
            nome: texto,
            tipo: z.enum(TIPOS_ALTERNATIVA).catch('normal'),
            custo: numero,
            tamanho: texto,
            tecnologia: texto,
            localizacao: texto,
          }),
        )
        .catch(() => []),
      riscosAmbientais: texto,
      indiceRiscoDesastre: numero,
      medidasRisco: texto,
    },
    () => ({ alternativas: [], riscosAmbientais: '', indiceRiscoDesastre: null, medidasRisco: '' }),
  ),
  financeira: objeto(
    {
      custoTotal: numero,
      cronograma: z.array(z.object({ id, ano: texto, valor: numero })).catch(() => []),
      fontes: z
        .array(z.object({ id, ano: texto, fonte: texto, valor: numero, situacao: z.enum(SITUACOES_FONTE).catch('prevista') }))
        .catch(() => []),
      custeio: objeto(
        {
          anoInicio: texto,
          linhas: z
            .array(z.object({ id, natureza: texto, valores: z.array(numero).catch(() => []) }))
            .catch(() => []),
        },
        () => ({ anoInicio: '', linhas: [] }),
      ),
      reservaPercentual: numero,
      impactoCusteioOrgao: texto,
    },
    () => ({
      custoTotal: null,
      cronograma: [],
      fontes: [],
      custeio: { anoInicio: '', linhas: [] },
      reservaPercentual: null,
      impactoCusteioOrgao: '',
    }),
  ),
  gerencial: objeto(
    {
      equipe: texto,
      responsavelTecnico: texto,
      estagio: z.enum(ESTAGIOS_PROJETO).nullable().catch(null),
      licencas: texto,
      terreno: texto,
      modalidade: texto,
      fornecedores: z.boolean().nullable().catch(null),
      fornecedoresObs: texto,
      riscos: z.array(z.object({ id, descricao: texto, mitigacao: texto })).catch(() => []),
      monitoramento: texto,
      indicadorEntrega: texto,
      estudos: z
        .object(Object.fromEntries(ITENS_ESTUDOS.map((i) => [i, situacaoEstudo])) as Record<ItemEstudo, typeof situacaoEstudo>)
        .catch(() => Object.fromEntries(ITENS_ESTUDOS.map((i) => [i, null])) as Record<ItemEstudo, null>),
    },
    () => ({
      equipe: '',
      responsavelTecnico: '',
      estagio: null,
      licencas: '',
      terreno: '',
      modalidade: '',
      fornecedores: null,
      fornecedoresObs: '',
      riscos: [],
      monitoramento: '',
      indicadorEntrega: '',
      estudos: Object.fromEntries(ITENS_ESTUDOS.map((i) => [i, null])) as Record<ItemEstudo, null>,
    }),
  ),
});

export type Proposta = z.infer<typeof esquemaProposta>;

export function normalizarProposta(json: unknown): Proposta {
  return esquemaProposta.parse(json && typeof json === 'object' ? json : {});
}

/** Rascunho vazio já tem algo salvo? (para decidir se parte da ficha) */
export function propostaTemConteudo(json: unknown): boolean {
  return Boolean(json && typeof json === 'object' && Object.keys(json).length > 0);
}

/** Primeira proposta: parte da última ficha-perfil enviada. */
export function propostaAPartirDaFicha(ficha: FichaPerfil): Proposta {
  const p = normalizarProposta({});
  p.estrategica.diagnostico = ficha.problema.texto;
  p.estrategica.populacoes.objetivo = {
    descricao: ficha.publico.descricao,
    quantidade: ficha.publico.quantidade,
  };
  p.estrategica.vinculoPpa = [
    [ficha.ppa.programaCodigo, ficha.ppa.programaNome].filter(Boolean).join(' '),
    [ficha.ppa.acaoCodigo, ficha.ppa.acaoNome].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(' · ');
  if (ficha.objetivo.indicador || ficha.objetivo.meta) {
    p.estrategica.indicadores = [
      {
        id: crypto.randomUUID(),
        nome: ficha.objetivo.indicador,
        linhaBase: [ficha.problema.valorBase, ficha.problema.anoBase].filter(Boolean).join(' em '),
        meta: ficha.objetivo.meta,
        ano: ficha.objetivo.anoMeta,
      },
    ];
  }
  p.economica.alternativas = ficha.alternativas.map((a) => ({
    id: a.id,
    nome: a.nome,
    tipo: a.tipo,
    custo: a.custo,
    tamanho: '',
    tecnologia: '',
    localizacao: '',
  }));
  p.financeira.custoTotal = ficha.custo.valor;
  if (ficha.custeio.composicao || ficha.custeio.valorAnual !== null) {
    p.financeira.custeio.linhas = [
      {
        id: crypto.randomUUID(),
        natureza: ficha.custeio.composicao || 'Custeio total',
        valores: Array.from({ length: ANOS_CUSTEIO }, () => ficha.custeio.valorAnual),
      },
    ];
  }
  p.gerencial.responsavelTecnico = [ficha.responsavel.nome, ficha.responsavel.cargo].filter(Boolean).join(', ');
  p.gerencial.estudos = { ...ficha.estudos.itens };
  return p;
}

/** Itens da proposta para o indicador de completude (não bloqueiam o envio, exceto o custo). */
export interface ItemCompletude {
  dimensao: 'estrategica' | 'economica' | 'financeira' | 'gerencial';
  rotulo: string;
  ok: boolean;
}

const tem = (s: string) => s.trim().length > 0;

export function completudeProposta(p: Proposta): ItemCompletude[] {
  const e = p.estrategica;
  const ec = p.economica;
  const f = p.financeira;
  const g = p.gerencial;
  return [
    { dimensao: 'estrategica', rotulo: 'Diagnóstico com linha de base', ok: tem(e.diagnostico) },
    {
      dimensao: 'estrategica',
      rotulo: 'Árvore de problemas (causas, efeitos, meios e ações)',
      ok: [e.arvore.causas, e.arvore.efeitos, e.arvore.meios, e.arvore.acoes].every((l) => l.some(tem)),
    },
    {
      dimensao: 'estrategica',
      rotulo: 'Populações de referência, afetada e objetivo',
      ok: [e.populacoes.referencia, e.populacoes.afetada, e.populacoes.objetivo].every(
        (x) => tem(x.descricao) && (x.quantidade ?? 0) > 0,
      ),
    },
    { dimensao: 'estrategica', rotulo: 'Vínculo com PPA e metas de governo', ok: tem(e.vinculoPpa) },
    { dimensao: 'estrategica', rotulo: 'Escopo', ok: tem(e.escopo) },
    {
      dimensao: 'estrategica',
      rotulo: 'Indicadores de resultado com meta',
      ok: e.indicadores.some((i) => tem(i.nome) && tem(i.meta) && tem(i.ano)),
    },
    {
      dimensao: 'economica',
      rotulo: '3 ou mais alternativas detalhadas',
      ok:
        ec.alternativas.filter((a) => tem(a.nome)).length >= 3 &&
        ec.alternativas.filter((a) => tem(a.nome)).every((a) => tem(a.tamanho) || tem(a.tecnologia) || tem(a.localizacao)),
    },
    { dimensao: 'economica', rotulo: 'Riscos e impactos ambientais', ok: tem(ec.riscosAmbientais) },
    {
      dimensao: 'economica',
      rotulo: 'Índice de risco de desastre e medidas',
      ok: ec.indiceRiscoDesastre !== null && tem(ec.medidasRisco),
    },
    { dimensao: 'financeira', rotulo: 'Custo total de investimento', ok: (f.custoTotal ?? 0) > 0 },
    { dimensao: 'financeira', rotulo: 'Cronograma físico-financeiro por ano', ok: f.cronograma.some((c) => (c.valor ?? 0) > 0) },
    { dimensao: 'financeira', rotulo: 'Fontes por ano com situação', ok: f.fontes.some((x) => (x.valor ?? 0) > 0) },
    {
      dimensao: 'financeira',
      rotulo: 'Custeio por natureza por 10 anos',
      ok: f.custeio.linhas.some((l) => tem(l.natureza) && l.valores.some((v) => v !== null)),
    },
    { dimensao: 'financeira', rotulo: 'Reserva para contingências (%)', ok: f.reservaPercentual !== null },
    { dimensao: 'financeira', rotulo: 'Impacto no custeio do órgão', ok: tem(f.impactoCusteioOrgao) },
    { dimensao: 'gerencial', rotulo: 'Equipe e responsável técnico', ok: tem(g.equipe) && tem(g.responsavelTecnico) },
    { dimensao: 'gerencial', rotulo: 'Estágio do projeto', ok: g.estagio !== null },
    { dimensao: 'gerencial', rotulo: 'Situação de licenças e terreno', ok: tem(g.licencas) && tem(g.terreno) },
    {
      dimensao: 'gerencial',
      rotulo: 'Modalidade de contratação e fornecedores',
      ok: tem(g.modalidade) && g.fornecedores !== null,
    },
    {
      dimensao: 'gerencial',
      rotulo: 'Riscos de execução com mitigação',
      ok: g.riscos.some((r) => tem(r.descricao) && tem(r.mitigacao)),
    },
    {
      dimensao: 'gerencial',
      rotulo: 'Plano de monitoramento e indicador de entrega',
      ok: tem(g.monitoramento) && tem(g.indicadorEntrega),
    },
    {
      dimensao: 'gerencial',
      rotulo: 'Situação dos estudos e licenças (checklist do campo 12)',
      ok: ITENS_ESTUDOS.every((i) => g.estudos[i] !== null),
    },
  ];
}

/** Para enviar ao Portão 2 basta o custo total (define o porte); o resto aparece como completude. */
export function bloqueioEnvioProposta(p: Proposta): string | null {
  if (p.financeira.custoTotal === null || p.financeira.custoTotal <= 0) {
    return 'Informe o custo total de investimento para enviar ao Portão 2.';
  }
  return null;
}
