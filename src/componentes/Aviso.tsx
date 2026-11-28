import type { ReactNode } from 'react';
import estilos from './Aviso.module.css';

interface Props {
  tipo: 'erro' | 'sucesso' | 'atencao' | 'info';
  children: ReactNode;
  acao?: { rotulo: string; aoClicar: () => void };
}

/** Mensagem destacada. Erros são anunciados ao leitor de tela. */
export function Aviso({ tipo, children, acao }: Props) {
  return (
    <div className={`${estilos.aviso} ${estilos[tipo] ?? ''}`} role={tipo === 'erro' ? 'alert' : 'status'}>
      <div>{children}</div>
      {acao && (
        <button type="button" className="botao" onClick={acao.aoClicar}>
          {acao.rotulo}
        </button>
      )}
    </div>
  );
}
