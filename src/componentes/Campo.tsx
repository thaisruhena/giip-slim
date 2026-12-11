import { useState, type ReactNode } from 'react';
import { formatarNumero, lerNumero } from '../dominio/formatos';
import estilos from './Campo.module.css';

interface PropsCampo {
  id: string;
  rotulo: string;
  dica?: string;
  erro?: string | null;
  children: ReactNode;
  largura?: 'cheia' | 'media' | 'curta';
}

/** Rótulo em caixa pequena + campo + dica/erro. Todo campo tem rótulo (acessibilidade). */
export function Campo({ id, rotulo, dica, erro, children, largura = 'cheia' }: PropsCampo) {
  return (
    <div className={`${estilos.campo} ${estilos[largura] ?? ''}`}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      {children}
      {dica && !erro && <p className={estilos.dica}>{dica}</p>}
      {erro && (
        <p className={estilos.erro} role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

interface PropsNumero {
  id: string;
  valor: number | null;
  aoMudar: (valor: number | null) => void;
  moeda?: boolean;
  casas?: number;
  placeholder?: string;
  descricao?: string;
  /** false para anos: mostra 2026, não 2.026. */
  agrupar?: boolean;
}

/**
 * Campo numérico que aceita "1.669.054,52" ou "1669054.52".
 * Mostra o número formatado quando o campo perde o foco.
 */
export function CampoNumero({ id, valor, aoMudar, moeda = false, casas = 2, placeholder, descricao, agrupar = true }: PropsNumero) {
  const formatar = (v: number | null) => (v === null ? '' : agrupar ? formatarNumero(v, casas) : String(v));
  const [texto, setTexto] = useState(() => formatar(valor));
  const [valorVisto, setValorVisto] = useState(valor);
  const [invalido, setInvalido] = useState(false);

  // Se o valor mudar por fora (ex.: ficha recarregada), atualiza o texto.
  if (valor !== valorVisto) {
    setValorVisto(valor);
    setTexto(formatar(valor));
    setInvalido(false);
  }

  return (
    <div className={estilos.numero}>
      {moeda && (
        <span className={estilos.prefixo} aria-hidden="true">
          R$
        </span>
      )}
      <input
        id={id}
        type="text"
        inputMode="decimal"
        className={`entrada numero ${estilos.entradaNumero} ${moeda ? estilos.comPrefixo : ''}`}
        value={texto}
        placeholder={placeholder}
        aria-invalid={invalido || undefined}
        aria-describedby={descricao}
        onChange={(e) => {
          setTexto(e.target.value);
          setInvalido(false);
          const n = lerNumero(e.target.value);
          if (e.target.value.trim() === '' || n !== null) {
            setValorVisto(n);
            aoMudar(n);
          }
        }}
        onBlur={() => {
          const n = lerNumero(texto);
          if (texto.trim() !== '' && n === null) setInvalido(true);
          else setTexto(formatar(n));
        }}
      />
      {invalido && <span className={estilos.erro}>Número inválido. Ex.: 1.669.054,52</span>}
    </div>
  );
}
