import { formatarMoeda } from '../dominio/formatos';
import { NOME_PORTE, SIGLA_PORTE, type Porte } from '../dominio/porte';
import { NOME_SEMAFORO, type Semaforo } from '../dominio/semaforo';
import { NOME_STATUS, type Status } from '../dominio/status';
import estilos from './Selos.module.css';

/** Semáforo: fundo suave + ponto + palavra. Nunca só a cor. */
export function SeloSemaforo({ semaforo, curto = false }: { semaforo: Semaforo | null; curto?: boolean }) {
  if (!semaforo) return <span className={estilos.vazio}>Sem parecer</span>;
  return (
    <span className={`${estilos.semaforo} ${estilos[semaforo] ?? ''} ${curto ? estilos.curto : ''}`}>
      <span className={estilos.ponto} aria-hidden="true">
        ●
      </span>
      {NOME_SEMAFORO[semaforo]}
    </span>
  );
}

/** Status: selo neutro com o nome por extenso. */
export function SeloStatus({ status }: { status: Status }) {
  return <span className={estilos.status}>{NOME_STATUS[status]}</span>;
}

/** Porte: etiqueta P / M / G com o nome no title; aviso de fronteira em ocre. */
export function EtiquetaPorte({
  porte,
  corteProximo,
  previsto = false,
}: {
  porte: Porte | null;
  corteProximo?: number | null;
  previsto?: boolean;
}) {
  if (!porte) return <span className={estilos.vazio}>—</span>;
  return (
    <span className={estilos.porteGrupo}>
      <abbr className={estilos.porte} title={`${previsto ? 'Porte previsto: ' : 'Porte: '}${NOME_PORTE[porte]}`}>
        {SIGLA_PORTE[porte]}
      </abbr>
      <span className="so-leitor">{NOME_PORTE[porte]}</span>
      {corteProximo ? (
        <span className={estilos.fronteira} title={`Perto do limite de porte (${formatarMoeda(corteProximo)})`}>
          <span aria-hidden="true">⚠</span> perto do limite de porte
        </span>
      ) : null}
    </span>
  );
}
