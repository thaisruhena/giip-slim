import type { Dimensao, Nota } from '../dominio/semaforo';
import { REGUA_GERAL, REGUA_POR_DIMENSAO } from '../dominio/regua';
import estilos from './Regua.module.css';

/** Régua 0–3: quatro colunas lado a lado; a da nota escolhida fica destacada. */
export function Regua({ dimensao, nota }: { dimensao: Dimensao; nota: Nota | null }) {
  const exemplos = REGUA_POR_DIMENSAO[dimensao];
  return (
    <div className={estilos.regua} aria-label="Régua de notas de 0 a 3">
      {([0, 1, 2, 3] as const).map((n) => (
        <div key={n} className={`${estilos.coluna} ${nota === n ? estilos.escolhida : ''}`}>
          <span className={estilos.numero}>{n}</span>
          <span className={estilos.geral}>{REGUA_GERAL[n]}</span>
          <span className={estilos.exemplo}>{exemplos[n]}</span>
        </div>
      ))}
    </div>
  );
}
