import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Confere se o e-mail está ativo em public.equipe.
 * A RLS só devolve linhas para quem é da equipe ativa; para os demais, a consulta volta vazia.
 * Lança erro se a consulta falhar (rede, banco pausado), para não confundir falha com "sem acesso".
 */
export async function emailAtivoNaEquipe(cliente: SupabaseClient, email: string): Promise<boolean> {
  const { data, error } = await cliente
    .from('equipe')
    .select('email')
    .eq('email', email.trim().toLowerCase())
    .eq('ativo', true)
    .limit(1);

  if (error) throw new Error(error.message);
  return data.length > 0;
}
