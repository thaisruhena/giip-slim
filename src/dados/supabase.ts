import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Só valores públicos entram no front: a URL do projeto e a publishable key.
// A proteção dos dados é a RLS do banco (supabase/schema.sql). Nunca use a chave secret/service_role aqui.
const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const chavePublica = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

/** true quando o build recebeu as duas variáveis com valores plausíveis. */
export const supabaseConfigurado = /^https:\/\/\S+$/.test(url) && chavePublica.length > 20;

/**
 * Cliente do Supabase, ou null se o site foi publicado sem a configuração.
 *
 * Usamos o fluxo PKCE porque as rotas usam o # da URL (HashRouter):
 * o link mágico volta como ".../giip-slim/?code=..." e o cliente troca o código pela sessão.
 */
export const supabase: SupabaseClient | null = supabaseConfigurado
  ? createClient(url, chavePublica, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/** Endereço para onde o link mágico leva de volta: a raiz do site, sem o #. */
export function enderecoDeRetorno(): string {
  return window.location.origin + import.meta.env.BASE_URL;
}
