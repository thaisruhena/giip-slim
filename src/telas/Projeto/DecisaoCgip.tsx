import { useState, type FormEvent } from 'react';
import { Aviso } from '../../componentes/Aviso';
import { mensagemDeErro } from '../../dados/cliente';
import { mudarStatus } from '../../dados/projetos';
import { formatarData, hojeISO } from '../../dominio/formatos';
import { DECISOES_CGIP, NOME_STATUS, type Status } from '../../dominio/status';
import estilos from './Projeto.module.css';

const ROTULO_DECISAO: Partial<Record<Status, string>> = {
  carteira: 'Aprovado: incluir na carteira priorizada',
  reformulacao: 'Devolvido para reformulação',
  arquivado: 'Recusado: arquivar',
};

/** Registra a decisão do CGIP (Aguardando CGIP → Carteira / Reformulação / Arquivado) com data e motivo. */
export function DecisaoCgip({ projetoId, aoRegistrar }: { projetoId: string; aoRegistrar: () => void }) {
  const [decisao, setDecisao] = useState<Status | ''>('');
  const [data, setData] = useState(hojeISO());
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function registrar(e: FormEvent) {
    e.preventDefault();
    if (!decisao) return setErro('Escolha a decisão do CGIP.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return setErro('Informe a data da reunião.');
    if (!motivo.trim()) return setErro('Informe o motivo ou a deliberação do CGIP.');
    setEnviando(true);
    setErro(null);
    try {
      await mudarStatus(projetoId, decisao, `Decisão do CGIP (reunião de ${formatarData(data)}): ${motivo.trim()}`);
      aoRegistrar();
    } catch (err) {
      setErro(mensagemDeErro(err));
      setEnviando(false);
    }
  }

  return (
    <form className={`cartao ${estilos.cgip}`} onSubmit={(e) => void registrar(e)} noValidate>
      <fieldset className={estilos.opcoesCgip}>
        <legend className="rotulo">Decisão</legend>
        {DECISOES_CGIP.map((s) => (
          <label key={s} className={estilos.opcaoCgip}>
            <input type="radio" name="decisao-cgip" checked={decisao === s} onChange={() => setDecisao(s)} />
            {ROTULO_DECISAO[s] ?? NOME_STATUS[s]}
          </label>
        ))}
      </fieldset>
      <div className={estilos.campoCgip}>
        <label htmlFor="cgip-data" className="rotulo">
          Data da reunião
        </label>
        <input id="cgip-data" type="date" className="entrada" value={data} onChange={(e) => setData(e.target.value)} />
      </div>
      <div className={estilos.campoCgip}>
        <label htmlFor="cgip-motivo" className="rotulo">
          Motivo / deliberação (obrigatório)
        </label>
        <textarea id="cgip-motivo" className="entrada" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div>
        <button type="submit" className="botao botao-primario" disabled={enviando}>
          {enviando ? 'Registrando…' : 'Registrar decisão do CGIP'}
        </button>
      </div>
    </form>
  );
}
