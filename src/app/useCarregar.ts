import { useCallback, useEffect, useState } from 'react';
import { mensagemDeErro } from '../dados/cliente';

interface Resultado<T> {
  dados: T | undefined;
  erro: string | null;
  carregando: boolean;
  recarregar: () => void;
}

/**
 * Carrega dados de forma assíncrona e recarrega quando a chave muda ou ao chamar recarregar().
 * Mantém os dados anteriores na tela enquanto recarrega.
 */
export function useCarregar<T>(chave: string, carregar: () => Promise<T>): Resultado<T> {
  const [rodada, setRodada] = useState(0);
  const [estado, setEstado] = useState<{ id: string; dados?: T; erro: string | null } | null>(null);
  const id = `${chave}#${rodada}`;

  useEffect(() => {
    let ativo = true;
    carregar()
      .then((dados) => {
        if (ativo) setEstado({ id, dados, erro: null });
      })
      .catch((e: unknown) => {
        if (ativo) setEstado((anterior) => ({ id, dados: anterior?.dados, erro: mensagemDeErro(e) }));
      });
    return () => {
      ativo = false;
    };
    // carregar é recriada a cada render; a chave e a rodada decidem quando recarregar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const recarregar = useCallback(() => setRodada((r) => r + 1), []);

  return {
    dados: estado?.dados,
    erro: estado?.id === id ? estado.erro : null,
    carregando: estado?.id !== id,
    recarregar,
  };
}
