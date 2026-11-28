import { createContext, useContext, type ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { carregarParametrosVigentes, type ParametrosVigentes } from '../dados/parametros';
import { Aviso } from '../componentes/Aviso';
import { useCarregar } from './useCarregar';

type ValorParametros = ParametrosVigentes & { recarregar: () => void };

const ContextoParametros = createContext<ValorParametros | null>(null);

/** Carrega os parâmetros vigentes uma vez para as telas protegidas. */
export function ParametrosProvider({ children }: { children?: ReactNode }) {
  const { dados, erro, recarregar } = useCarregar('parametros', carregarParametrosVigentes);

  if (!dados) {
    if (erro) {
      return (
        <Aviso tipo="erro" acao={{ rotulo: 'Tentar de novo', aoClicar: recarregar }}>
          Não foi possível carregar os parâmetros do sistema. {erro}
        </Aviso>
      );
    }
    return <p role="status">Carregando…</p>;
  }

  return (
    <ContextoParametros.Provider value={{ ...dados, recarregar }}>{children ?? <Outlet />}</ContextoParametros.Provider>
  );
}

export function useParametros(): ValorParametros {
  const valor = useContext(ContextoParametros);
  if (!valor) throw new Error('useParametros precisa estar dentro de <ParametrosProvider>.');
  return valor;
}
