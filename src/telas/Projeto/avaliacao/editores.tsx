// Pequenos editores usados nas entradas da avaliação econômica.

import type { ReactNode } from 'react';
import { CampoNumero } from '../../../componentes/Campo';
import type { EntradasAvaliacao } from '../../../motor/niveis';
import estilos from '../Avaliacao.module.css';

/** Atualiza as entradas com uma função que muda uma cópia. */
export type Atualizar = (mudar: (e: EntradasAvaliacao) => void) => void;

export function Secao({ titulo, ajuda, children, aberta = true }: { titulo: string; ajuda?: string; children: ReactNode; aberta?: boolean }) {
  return (
    <details className={estilos.secao} open={aberta}>
      <summary className={estilos.resumoSecao}>
        <span className="titulo-secao">{titulo}</span>
        {ajuda && <span className={estilos.ajuda}>{ajuda}</span>}
      </summary>
      <div className={estilos.corpoSecao}>{children}</div>
    </details>
  );
}

/** Número com rótulo visível (fora de tabela). */
export function CampoNum({
  id,
  rotulo,
  valor,
  aoMudar,
  casas = 2,
  moeda = false,
  dica,
  ano = false,
}: {
  id: string;
  rotulo: string;
  valor: number | null | undefined;
  aoMudar: (v: number | null) => void;
  casas?: number;
  moeda?: boolean;
  dica?: string;
  ano?: boolean;
}) {
  return (
    <div className={estilos.campo}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <CampoNumero id={id} valor={valor ?? null} aoMudar={aoMudar} casas={casas} moeda={moeda} agrupar={!ano} />
      {dica && <span className={estilos.ajuda}>{dica}</span>}
    </div>
  );
}

/** Número dentro de tabela (rótulo só para leitor de tela). */
export function CelulaNum({
  id,
  rotulo,
  valor,
  aoMudar,
  casas = 2,
  ano = false,
}: {
  id: string;
  rotulo: string;
  valor: number | null | undefined;
  aoMudar: (v: number | null) => void;
  casas?: number;
  ano?: boolean;
}) {
  return (
    <>
      <label htmlFor={id} className="so-leitor">
        {rotulo}
      </label>
      <CampoNumero id={id} valor={valor ?? null} aoMudar={aoMudar} casas={casas} agrupar={!ano} />
    </>
  );
}

export function CampoTexto({
  id,
  rotulo,
  valor,
  aoMudar,
  linhas,
}: {
  id: string;
  rotulo: string;
  valor: string | undefined;
  aoMudar: (v: string) => void;
  linhas?: number;
}) {
  return (
    <div className={`${estilos.campo} ${linhas ? estilos.largo : ''}`}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      {linhas ? (
        <textarea id={id} className="entrada" rows={linhas} value={valor ?? ''} onChange={(e) => aoMudar(e.target.value)} />
      ) : (
        <input id={id} className="entrada" value={valor ?? ''} onChange={(e) => aoMudar(e.target.value)} />
      )}
    </div>
  );
}

/**
 * Valor numérico que também pode vir de uma biblioteca setorial ("edu") ou ser o fator padrão ("FCP").
 * Ex.: valor unitário de um benefício de educação = "edu".
 */
export function CelulaNumOuEspecial<E extends string>({
  id,
  rotulo,
  valor,
  aoMudar,
  especiais,
  casas = 4,
}: {
  id: string;
  rotulo: string;
  valor: number | E | null | undefined;
  aoMudar: (v: number | E | null) => void;
  especiais: { valor: E; rotulo: string }[];
  casas?: number;
}) {
  const especial = especiais.find((x) => x.valor === valor);
  return (
    <div className={estilos.numOuEspecial}>
      <label htmlFor={`${id}-modo`} className="so-leitor">
        {rotulo}: origem
      </label>
      <select
        id={`${id}-modo`}
        className="entrada"
        value={especial ? especial.valor : 'numero'}
        onChange={(e) => aoMudar(e.target.value === 'numero' ? null : (e.target.value as E))}
      >
        <option value="numero">Número</option>
        {especiais.map((x) => (
          <option key={x.valor} value={x.valor}>
            {x.rotulo}
          </option>
        ))}
      </select>
      {!especial && (
        <CelulaNum id={id} rotulo={rotulo} valor={typeof valor === 'number' ? valor : null} aoMudar={aoMudar} casas={casas} />
      )}
    </div>
  );
}

export function SelecaoCategoria({
  id,
  rotulo,
  valor,
  categorias,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  valor: string | undefined;
  categorias: string[];
  aoMudar: (v: string) => void;
}) {
  const opcoes = valor && !categorias.includes(valor) ? [...categorias, valor] : categorias;
  return (
    <>
      <label htmlFor={id} className="so-leitor">
        {rotulo}
      </label>
      <select id={id} className="entrada" value={valor ?? ''} onChange={(e) => aoMudar(e.target.value)}>
        <option value="">Sem categoria (FC = 1)</option>
        {opcoes.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </>
  );
}
