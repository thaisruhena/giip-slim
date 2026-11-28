import { useRef, useState, type FormEvent } from 'react';
import { enviarAnexo, linkTemporario, NOME_TIPO_ANEXO, TAMANHO_MAXIMO, TIPO_POR_ITEM, type Anexo, type TipoAnexo } from '../dados/anexos';
import { mensagemDeErro } from '../dados/cliente';
import { ITENS_ESTUDOS, NOME_ITEM_ESTUDO, type ItemEstudo } from '../dominio/fichaPerfil';
import { formatarDataHora } from '../dominio/formatos';
import { Aviso } from './Aviso';
import estilos from './PainelAnexos.module.css';

interface Props {
  projetoId: string;
  anexos: Anexo[];
  /** Mostra o formulário de envio. Anexos nunca são apagados. */
  permitirEnvio: boolean;
  aoEnviar: () => void;
}

const TIPOS_ENVIO: TipoAnexo[] = ['estudo', 'licenca', 'projeto_basico', 'projeto_executivo', 'outro'];

/** Lista de anexos com download por link temporário e envio de novos arquivos. */
export function PainelAnexos({ projetoId, anexos, permitirEnvio, aoEnviar }: Props) {
  return (
    <div className={estilos.painel}>
      {permitirEnvio && <FormularioAnexo projetoId={projetoId} aoEnviar={aoEnviar} />}
      {anexos.length === 0 ? (
        <p className={estilos.vazio}>Nenhum documento anexado.</p>
      ) : (
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Documento</th>
              <th scope="col">Tipo</th>
              <th scope="col">Item do checklist</th>
              <th scope="col">Enviado</th>
              <th scope="col">
                <span className="so-leitor">Baixar</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {anexos.map((a) => (
              <tr key={a.id}>
                <td className={estilos.nome}>{a.nome}</td>
                <td>{NOME_TIPO_ANEXO[a.tipo]}</td>
                <td>{a.item_checklist ? NOME_ITEM_ESTUDO[a.item_checklist] : '—'}</td>
                <td className={estilos.carimbo}>
                  {formatarDataHora(a.enviado_em)}
                  <br />
                  {a.enviado_por}
                </td>
                <td>
                  <BotaoBaixar caminho={a.caminho} nome={a.nome} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function BotaoBaixar({ caminho, nome, rotulo = 'Baixar' }: { caminho: string; nome: string; rotulo?: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [abrindo, setAbrindo] = useState(false);
  async function baixar() {
    setAbrindo(true);
    setErro(null);
    try {
      const url = await linkTemporario(caminho);
      window.open(url, '_blank', 'noopener');
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setAbrindo(false);
    }
  }
  return (
    <>
      <button type="button" className="botao botao-pequeno" onClick={() => void baixar()} disabled={abrindo} aria-label={`${rotulo}: ${nome}`}>
        {abrindo ? 'Abrindo…' : rotulo}
      </button>
      {erro && <span className={estilos.erro}>{erro}</span>}
    </>
  );
}

function FormularioAnexo({ projetoId, aoEnviar }: { projetoId: string; aoEnviar: () => void }) {
  const arquivoRef = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [item, setItem] = useState<ItemEstudo | ''>('');
  const [tipo, setTipo] = useState<TipoAnexo>('estudo');
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setOk(null);
    if (!arquivo) {
      setErro('Escolha o arquivo.');
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO) {
      setErro('O arquivo passa de 50 MB. Reduza o tamanho e envie de novo.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await enviarAnexo({ projetoId, versaoId: null, tipo, itemChecklist: item || null, arquivo, nome: arquivo.name });
      setOk(`"${arquivo.name}" anexado.`);
      setArquivo(null);
      setItem('');
      if (arquivoRef.current) arquivoRef.current.value = '';
      aoEnviar();
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className={`cartao ${estilos.formulario}`} onSubmit={(e) => void enviar(e)}>
      <div className={estilos.campo}>
        <label htmlFor="anexo-arquivo" className="rotulo">
          Arquivo (até 50 MB)
        </label>
        <input
          id="anexo-arquivo"
          ref={arquivoRef}
          type="file"
          className={estilos.arquivo}
          onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
        />
      </div>
      <div className={estilos.campo}>
        <label htmlFor="anexo-item" className="rotulo">
          Item do checklist (campo 12)
        </label>
        <select
          id="anexo-item"
          className="entrada"
          value={item}
          onChange={(e) => {
            const novo = e.target.value as ItemEstudo | '';
            setItem(novo);
            if (novo) setTipo(TIPO_POR_ITEM[novo]);
          }}
        >
          <option value="">Nenhum (documento geral)</option>
          {ITENS_ESTUDOS.map((i) => (
            <option key={i} value={i}>
              {NOME_ITEM_ESTUDO[i]}
            </option>
          ))}
        </select>
      </div>
      <div className={estilos.campo}>
        <label htmlFor="anexo-tipo" className="rotulo">
          Tipo
        </label>
        <select id="anexo-tipo" className="entrada" value={tipo} onChange={(e) => setTipo(e.target.value as TipoAnexo)}>
          {TIPOS_ENVIO.map((t) => (
            <option key={t} value={t}>
              {NOME_TIPO_ANEXO[t]}
            </option>
          ))}
        </select>
      </div>
      <div className={estilos.acao}>
        <button type="submit" className="botao" disabled={enviando}>
          {enviando ? 'Enviando…' : 'Anexar documento'}
        </button>
      </div>
      <p className={estilos.dica}>Documentos anexados não podem ser trocados nem apagados.</p>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {ok && <Aviso tipo="sucesso">{ok}</Aviso>}
    </form>
  );
}
