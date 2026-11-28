import { describe, expect, it } from 'vitest';
import { MENSAGEM_SEM_ACESSO, mensagemErroEnvioLink, mensagemErroRetornoLink } from './mensagensLogin';

describe('mensagemErroEnvioLink', () => {
  it('e-mail fora da lista de usuários recebe a mensagem de sem acesso', () => {
    expect(mensagemErroEnvioLink({ code: 'otp_disabled', message: 'Signups not allowed for otp' })).toBe(
      MENSAGEM_SEM_ACESSO,
    );
    expect(mensagemErroEnvioLink({ message: 'Signups not allowed for otp', status: 422 })).toBe(
      MENSAGEM_SEM_ACESSO,
    );
  });

  it('limite de envios pede para aguardar', () => {
    expect(mensagemErroEnvioLink({ code: 'over_email_send_rate_limit', status: 429 })).toMatch(/Aguarde/);
  });

  it('erro desconhecido tem mensagem genérica em português', () => {
    expect(mensagemErroEnvioLink({ message: 'boom' })).toBe(
      'Não foi possível enviar o link agora. Tente de novo em instantes.',
    );
  });
});

describe('mensagemErroRetornoLink', () => {
  it('link expirado', () => {
    expect(mensagemErroRetornoLink('otp_expired', 'Email link is invalid or has expired')).toMatch(/expirou/);
  });

  it('link aberto em outro navegador', () => {
    expect(mensagemErroRetornoLink(null, 'PKCE code verifier not found in storage')).toMatch(/mesmo navegador/);
  });
});
