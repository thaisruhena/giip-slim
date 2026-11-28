// Mensagens do login em português, a partir dos erros devolvidos pelo Supabase.

export const MENSAGEM_SEM_ACESSO = 'Seu e-mail não tem acesso. Fale com a equipe GIIP.';

interface ErroSupabase {
  message?: string;
  code?: string;
  status?: number;
}

/** Traduz o erro do envio do link mágico (signInWithOtp). */
export function mensagemErroEnvioLink(erro: ErroSupabase): string {
  const texto = (erro.message ?? '').toLowerCase();
  const codigo = erro.code ?? '';

  if (codigo === 'otp_disabled' || codigo === 'signup_disabled' || texto.includes('signups not allowed')) {
    return MENSAGEM_SEM_ACESSO;
  }
  if (erro.status === 429 || codigo.includes('rate_limit') || texto.includes('rate limit')) {
    return 'Muitos pedidos de link em pouco tempo. Aguarde alguns minutos e tente de novo.';
  }
  if (codigo === 'email_address_invalid' || (texto.includes('invalid') && texto.includes('email'))) {
    return 'Confira o e-mail digitado e tente de novo.';
  }
  return 'Não foi possível enviar o link agora. Tente de novo em instantes.';
}

/**
 * Traduz o erro que volta na URL quando o link mágico não serve
 * (por exemplo, ?error=access_denied&error_code=otp_expired).
 */
export function mensagemErroRetornoLink(codigo: string | null, descricao: string | null): string {
  const texto = `${codigo ?? ''} ${descricao ?? ''}`.toLowerCase();
  if (texto.includes('expired') || texto.includes('invalid')) {
    return 'Este link expirou ou já foi usado. Peça um novo link abaixo.';
  }
  if (texto.includes('code verifier') || texto.includes('pkce')) {
    return 'Abra o link no mesmo navegador em que você pediu o acesso, ou peça um novo link abaixo.';
  }
  return 'Não foi possível entrar com este link. Peça um novo link abaixo.';
}
