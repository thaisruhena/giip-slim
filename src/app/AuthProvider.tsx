import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { emailAtivoNaEquipe } from '../dados/equipe';
import { supabase } from '../dados/supabase';
import { MENSAGEM_SEM_ACESSO, mensagemErroRetornoLink } from '../dominio/mensagensLogin';

/**
 * Estados do acesso:
 * - carregando: lendo a sessão salva ou trocando o código do link mágico
 * - anonimo: sem sessão
 * - verificando: com sessão, conferindo se o e-mail está ativo em public.equipe
 * - autorizado: da equipe ativa
 * - erro: não foi possível conferir (rede, banco pausado)
 */
export type EstadoAcesso = 'carregando' | 'anonimo' | 'verificando' | 'autorizado' | 'erro';

interface ValorAuth {
  estado: EstadoAcesso;
  email: string | null;
  /** Aviso para mostrar na tela Entrar (sem acesso, link expirado…). */
  aviso: string | null;
  limparAviso: () => void;
  sair: () => Promise<void>;
  tentarDeNovo: () => void;
}

const ContextoAuth = createContext<ValorAuth | null>(null);

/** Lê e remove da URL os parâmetros que o link mágico deixa (?code=, ?error=…), mantendo o #rota. */
function lerELimparRetornoDoLink(): string | null {
  const params = new URLSearchParams(window.location.search);
  const temErro = params.has('error') || params.has('error_code') || params.has('error_description');
  // O erro do link também pode vir depois do # em alguns casos.
  const hash = window.location.hash;
  const paramsHash = hash.includes('error=') ? new URLSearchParams(hash.replace(/^#\/?/, '')) : null;

  let aviso: string | null = null;
  if (temErro) {
    aviso = mensagemErroRetornoLink(params.get('error_code'), params.get('error_description'));
  } else if (paramsHash) {
    aviso = mensagemErroRetornoLink(paramsHash.get('error_code'), paramsHash.get('error_description'));
  }
  return aviso;
}

function limparUrl(): void {
  const { origin, pathname, search, hash } = window.location;
  const hashLimpo = hash.includes('error=') || hash.includes('access_token=') ? '' : hash;
  if (search || hashLimpo !== hash) {
    window.history.replaceState(null, '', origin + pathname + hashLimpo);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined = ainda lendo a sessão; sem Supabase configurado não há sessão possível.
  const [sessao, setSessao] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [aviso, setAviso] = useState<string | null>(() => lerELimparRetornoDoLink());
  const [tentativa, setTentativa] = useState(0);
  // Resultado da conferência na equipe, ligado ao e-mail e à tentativa que o produziram.
  const [conferencia, setConferencia] = useState<{
    email: string;
    tentativa: number;
    resultado: 'autorizado' | 'negado' | 'erro';
  } | null>(null);

  // 1. Sessão: a salva no navegador, ou a criada pelo ?code= do link mágico.
  useEffect(() => {
    if (!supabase) return;
    let ativo = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error) setAviso(mensagemErroRetornoLink(error.code ?? null, error.message));
        setSessao(data.session);
      })
      .finally(limparUrl);

    // Não chamar o Supabase dentro deste callback (recomendação da biblioteca): só guardar a sessão.
    const { data } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      if (ativo) setSessao(novaSessao);
    });
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const email = sessao?.user.email?.toLowerCase() ?? null;

  // 2. Com sessão, conferir se o e-mail está ativo na equipe. Se não estiver, avisar e sair.
  useEffect(() => {
    if (!supabase || !email) return;
    const cliente = supabase;
    let ativo = true;
    emailAtivoNaEquipe(cliente, email)
      .then(async (daEquipe) => {
        if (!ativo) return;
        setConferencia({ email, tentativa, resultado: daEquipe ? 'autorizado' : 'negado' });
        if (!daEquipe) {
          setAviso(MENSAGEM_SEM_ACESSO);
          await cliente.auth.signOut();
        }
      })
      .catch(() => {
        if (ativo) setConferencia({ email, tentativa, resultado: 'erro' });
      });
    return () => {
      ativo = false;
    };
  }, [email, tentativa]);

  let estado: EstadoAcesso;
  if (sessao === undefined) estado = 'carregando';
  else if (!email) estado = 'anonimo';
  else if (conferencia?.email !== email || conferencia.tentativa !== tentativa) estado = 'verificando';
  else if (conferencia.resultado === 'autorizado') estado = 'autorizado';
  else if (conferencia.resultado === 'erro') estado = 'erro';
  else estado = 'verificando'; // negado: aguardando a saída

  const sair = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
  }, []);

  const limparAviso = useCallback(() => setAviso(null), []);
  const tentarDeNovo = useCallback(() => setTentativa((n) => n + 1), []);

  const valor = useMemo<ValorAuth>(
    () => ({ estado, email, aviso, limparAviso, sair, tentarDeNovo }),
    [estado, email, aviso, limparAviso, sair, tentarDeNovo],
  );

  return <ContextoAuth.Provider value={valor}>{children}</ContextoAuth.Provider>;
}

export function useAuth(): ValorAuth {
  const valor = useContext(ContextoAuth);
  if (!valor) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return valor;
}
