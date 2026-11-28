import { useEffect, useRef, useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../dados/cliente';
import { mudarStatus } from '../dados/projetos';
import { exigeMotivo, NOME_STATUS, rotuloAcaoStatus, type Status } from '../dominio/status';
import { Aviso } from './Aviso';
import estilos from './DialogoStatus.module.css';

interface Props {
  projetoId: string;
  de: Status;
  para: Status;
  motivoSugerido?: string;
  aoFechar: () => void;
  aoConcluir: () => void;
}

/** Confirma a mudança de status, pedindo o motivo quando o banco exige. Usa mudar_status (RPC). */
export function DialogoStatus({ projetoId, de, para, motivoSugerido = '', aoFechar, aoConcluir }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState(motivoSugerido);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const obrigatorio = exigeMotivo(de, para);

  useEffect(() => {
    const dialogo = ref.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
    return () => dialogo?.close();
  }, []);

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    if (obrigatorio && !motivo.trim()) {
      setErro('Informe o motivo.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await mudarStatus(projetoId, para, motivo);
      aoConcluir();
    } catch (err) {
      setErro(mensagemDeErro(err));
      setEnviando(false);
    }
  }

  return (
    <dialog ref={ref} className={estilos.dialogo} onCancel={aoFechar} aria-labelledby="titulo-dialogo-status">
      <form onSubmit={(e) => void confirmar(e)} className={estilos.corpo}>
        <h2 id="titulo-dialogo-status" className="titulo-secao">
          {rotuloAcaoStatus(de, para)}
        </h2>
        <p className={estilos.texto}>
          {NOME_STATUS[de]} → <strong>{NOME_STATUS[para]}</strong>. A mudança fica registrada no histórico, com
          data e autor.
        </p>
        <div className={estilos.campo}>
          <label htmlFor="motivo-status" className="rotulo">
            Motivo {obrigatorio ? '(obrigatório)' : '(opcional)'}
          </label>
          <textarea
            id="motivo-status"
            className="entrada"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            required={obrigatorio}
          />
        </div>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className={estilos.acoes}>
          <button type="button" className="botao" onClick={aoFechar} disabled={enviando}>
            Cancelar
          </button>
          <button type="submit" className="botao botao-primario" disabled={enviando}>
            {enviando ? 'Registrando…' : 'Confirmar'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
