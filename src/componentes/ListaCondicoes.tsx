import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../dados/cliente';
import { cumprirCondicao, type Condicao } from '../dados/projetos';
import { NOME_SITUACAO_CONDICAO, situacaoExibida } from '../dominio/condicoes';
import { formatarData, formatarDataHora, hojeISO } from '../dominio/formatos';
import { NOME_DIMENSAO } from '../dominio/semaforo';
import { Aviso } from './Aviso';
import estilos from './ListaCondicoes.module.css';

interface Props {
  condicoes: Condicao[];
  aoAtualizar: () => void;
  /** Esconde as cumpridas (ex.: no Resumo, só as pendentes). */
  soPendentes?: boolean;
}

/** Condições do amarelo: vencidas destacadas; cumprir exige evidência. */
export function ListaCondicoes({ condicoes, aoAtualizar, soPendentes = false }: Props) {
  const hoje = hojeISO();
  const lista = soPendentes ? condicoes.filter((c) => c.situacao !== 'cumprida') : condicoes;

  if (lista.length === 0) {
    return <p className={estilos.vazio}>{soPendentes ? 'Nenhuma condição em aberto.' : 'Nenhuma condição registrada.'}</p>;
  }

  return (
    <ul className={estilos.lista}>
      {lista.map((c) => (
        <ItemCondicao key={c.id} condicao={c} situacao={situacaoExibida(c, hoje)} aoAtualizar={aoAtualizar} />
      ))}
    </ul>
  );
}

function ItemCondicao({
  condicao: c,
  situacao,
  aoAtualizar,
}: {
  condicao: Condicao;
  situacao: 'aberta' | 'cumprida' | 'vencida';
  aoAtualizar: () => void;
}) {
  const [abrindo, setAbrindo] = useState(false);
  const [evidencia, setEvidencia] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function cumprir(e: FormEvent) {
    e.preventDefault();
    if (!evidencia.trim()) {
      setErro('Descreva a evidência de que a condição foi cumprida.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await cumprirCondicao(c.id, evidencia);
      aoAtualizar();
    } catch (err) {
      setErro(mensagemDeErro(err));
      setEnviando(false);
    }
  }

  return (
    <li className={`${estilos.item} ${situacao === 'vencida' ? estilos.vencida : ''}`}>
      <div className={estilos.cabeca}>
        <span className={`${estilos.situacao} ${estilos[situacao] ?? ''}`}>
          {situacao === 'vencida' && <span aria-hidden="true">⚠ </span>}
          {NOME_SITUACAO_CONDICAO[situacao]}
        </span>
        <span className="rotulo">{NOME_DIMENSAO[c.dimensao]}</span>
      </div>
      <p className={estilos.descricao}>{c.descricao}</p>
      <dl className={estilos.detalhes}>
        <div>
          <dt>Prazo</dt>
          <dd className="numero">{formatarData(c.prazo)}</dd>
        </div>
        <div>
          <dt>Responsável no órgão</dt>
          <dd>{c.responsavel}</dd>
        </div>
      </dl>

      {c.situacao === 'cumprida' ? (
        <p className={estilos.evidencia}>
          <strong>Evidência:</strong> {c.evidencia}
          {c.atualizado_em && (
            <span className={estilos.carimbo}>
              {' '}
              · registrada por {c.atualizado_por} em {formatarDataHora(c.atualizado_em)}
            </span>
          )}
        </p>
      ) : abrindo ? (
        <form className={estilos.formulario} onSubmit={(e) => void cumprir(e)}>
          <label htmlFor={`evidencia-${c.id}`} className="rotulo">
            Evidência (obrigatória)
          </label>
          <textarea
            id={`evidencia-${c.id}`}
            className="entrada"
            value={evidencia}
            onChange={(e) => setEvidencia(e.target.value)}
            placeholder="Ex.: Ofício nº 123/2026 com a linha de base atualizada, anexado ao processo SEI 00000-00.00/26-0"
          />
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <div className={estilos.acoes}>
            <button type="button" className="botao botao-pequeno" onClick={() => setAbrindo(false)} disabled={enviando}>
              Cancelar
            </button>
            <button type="submit" className="botao botao-pequeno" disabled={enviando}>
              {enviando ? 'Registrando…' : 'Registrar como cumprida'}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="botao botao-pequeno" onClick={() => setAbrindo(true)}>
          Marcar como cumprida
        </button>
      )}
    </li>
  );
}
