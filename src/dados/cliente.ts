import type { SupabaseClient } from '@supabase/supabase-js';
import { traduzirErroBanco, type ErroBanco } from '../dominio/errosBanco';
import { supabase } from './supabase';

/** Erro com mensagem já em português, pronta para a tela. */
export class ErroOperacao extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroOperacao';
  }
}

export function cliente(): SupabaseClient {
  if (!supabase) throw new ErroOperacao('O site não está ligado ao banco de dados.');
  return supabase;
}

/** Lança ErroOperacao (em português) se a resposta do Supabase trouxe erro. */
export function verificar<T>(resposta: { data: T; error: ErroBanco | null }): T {
  if (resposta.error) throw new ErroOperacao(traduzirErroBanco(resposta.error));
  return resposta.data;
}

/** Mensagem para a tela a partir de qualquer erro. */
export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ErroOperacao) return erro.message;
  if (erro instanceof Error) return traduzirErroBanco(erro);
  return traduzirErroBanco(null);
}
