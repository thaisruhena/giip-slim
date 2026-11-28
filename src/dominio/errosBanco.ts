// Traduz erros do Supabase/Postgres para mensagens em português que dizem o que fazer.
// As mensagens das funções do banco (mudar_status, enviar_ficha_perfil…) já vêm em português
// e passam direto.

export interface ErroBanco {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

const RESTRICOES: Record<string, string> = {
  condicao_cumprida_exige_evidencia: 'Para marcar a condição como cumprida, descreva a evidência.',
  nota_acima_do_teto_exige_justificativa: 'A nota Econômica está acima do teto sugerido: justifique.',
  pareceres_just_estrategica_check: 'Escreva a justificativa da dimensão Estratégica.',
  pareceres_just_economica_check: 'Escreva a justificativa da dimensão Econômica.',
  pareceres_just_financeira_check: 'Escreva a justificativa da dimensão Financeira.',
  pareceres_just_gerencial_check: 'Escreva a justificativa da dimensão Gerencial.',
  projetos_valor_estimado_check: 'O valor estimado não pode ser negativo.',
};

export function traduzirErroBanco(erro: ErroBanco | Error | null | undefined): string {
  if (!erro) return 'Não foi possível concluir a operação. Tente de novo.';
  const mensagem = erro.message ?? '';
  const codigo = 'code' in erro ? (erro.code ?? '') : '';

  // Exceções levantadas pelas nossas funções e gatilhos (raise exception): já em português.
  if (codigo === 'P0001' && mensagem) return mensagem;

  for (const [restricao, texto] of Object.entries(RESTRICOES)) {
    if (mensagem.includes(restricao)) return texto;
  }

  if (codigo === '42501' || /row-level security|permission denied/i.test(mensagem)) {
    return 'Sem permissão para esta operação. Confira se você está logado com um e-mail da equipe GIIP.';
  }
  if (codigo === '23505') return 'Este registro já existe (duplicado). Recarregue a página e confira.';
  if (codigo === '23502') return 'Falta preencher um campo obrigatório.';
  if (codigo === '22P02' || codigo === '22003') return 'Há um valor em formato inválido. Confira números e datas.';
  if (codigo === 'PGRST202' || /could not find the function/i.test(mensagem)) {
    return 'O banco ainda não tem as funções desta versão. Rode o arquivo supabase/002_portao1.sql no SQL Editor do Supabase.';
  }
  if (/failed to fetch|network|load failed/i.test(mensagem)) {
    return 'Sem conexão com o banco. Verifique a internet e tente de novo.';
  }
  if (/JWT expired|invalid jwt/i.test(mensagem)) return 'Sua sessão expirou. Saia e entre de novo.';
  return 'Não foi possível concluir a operação. Tente de novo; se o erro continuar, avise a equipe GIIP.';
}
