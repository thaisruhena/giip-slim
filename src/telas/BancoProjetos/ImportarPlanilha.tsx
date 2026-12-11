import { useRef, useState } from 'react';
import { useParametros } from '../../app/ParametrosProvider';
import { Aviso } from '../../componentes/Aviso';
import { mensagemDeErro } from '../../dados/cliente';
import { baixarTexto, lerPlanilha } from '../../dados/exportar';
import { codigosDeOrigemExistentes, importarProjetos } from '../../dados/painel';
import { cabecalhoModelo, converterPlanilha, type ResultadoLinha } from '../../dominio/importacao';
import estilos from './BancoProjetos.module.css';

/**
 * Importação em lote do teste retroativo: baixar o modelo, enviar o arquivo, ver a prévia com
 * erros por linha e confirmar. Só as linhas sem erro são importadas.
 */
export function ImportarPlanilha({ aoFechar, aoImportar }: { aoFechar: () => void; aoImportar: (qtd: number) => void }) {
  const parametros = useParametros();
  const arquivoRef = useRef<HTMLInputElement>(null);
  const [nomeArquivo, setNomeArquivo] = useState('');
  const [previa, setPrevia] = useState<ResultadoLinha[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<'lendo' | 'importando' | null>(null);

  const validas = previa?.filter((r) => r.projeto) ?? [];
  const comErro = previa?.filter((r) => !r.projeto) ?? [];

  async function ler(arquivo: File) {
    setOcupado('lendo');
    setErro(null);
    setPrevia(null);
    setNomeArquivo(arquivo.name);
    try {
      const [linhas, codigos] = await Promise.all([lerPlanilha(arquivo), codigosDeOrigemExistentes()]);
      if (linhas.length === 0) {
        setErro('A planilha não tem linhas de projeto.');
      } else {
        setPrevia(
          converterPlanilha(linhas, {
            orgaos: parametros.orgaos,
            regioes: parametros.regioes,
            fontes: parametros.fontes,
            codigosExistentes: codigos,
          }),
        );
      }
    } catch (e) {
      setErro(`Não foi possível ler o arquivo. Use o modelo (.csv com ";" ou .xlsx). ${mensagemDeErro(e)}`);
    } finally {
      setOcupado(null);
    }
  }

  async function importar() {
    setOcupado('importando');
    setErro(null);
    try {
      const qtd = await importarProjetos(validas.map((r) => r.projeto!));
      aoImportar(qtd);
    } catch (e) {
      setErro(mensagemDeErro(e));
      setOcupado(null);
    }
  }

  return (
    <section className={`cartao ${estilos.importar}`} aria-labelledby="titulo-importar">
      <header className={estilos.cabecaImportar}>
        <h2 id="titulo-importar" className="titulo-secao">
          Importar planilha · teste retroativo
        </h2>
        <button type="button" className="botao-link" onClick={aoFechar}>
          Fechar
        </button>
      </header>
      <ol className={estilos.passos}>
        <li>
          Baixe o{' '}
          <button type="button" className="botao-link" onClick={() => baixarTexto(cabecalhoModelo() + '\n', 'modelo-importacao-funrigs.csv')}>
            modelo da planilha (.csv)
          </button>{' '}
          e preencha uma linha por projeto, só com o que está nos documentos do Funrigs. Campo sem informação fica vazio: é o que o
          teste mede.
        </li>
        <li>
          <label htmlFor="arquivo-importacao">Envie o arquivo (.csv ou .xlsx): </label>
          <input
            id="arquivo-importacao"
            ref={arquivoRef}
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void ler(f);
            }}
          />
        </li>
        <li>Confira a prévia e confirme. Os projetos entram como Em análise · Portão 1, marcados como teste retroativo.</li>
      </ol>

      {ocupado === 'lendo' && <p role="status">Lendo {nomeArquivo}…</p>}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {previa && (
        <>
          <p className={estilos.resumoPrevia} role="status">
            <strong>{nomeArquivo}</strong>: {previa.length} linha(s) · <strong>{validas.length} pronta(s) para importar</strong>
            {comErro.length > 0 && ` · ${comErro.length} com erro (ficam de fora)`}
          </p>
          <div className={estilos.rolagemPrevia}>
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col" className="direita">
                    Linha
                  </th>
                  <th scope="col">Código</th>
                  <th scope="col">Projeto</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Erros e avisos</th>
                </tr>
              </thead>
              <tbody>
                {previa.map((r) => (
                  <tr key={r.linha} className={r.projeto ? undefined : estilos.linhaErro}>
                    <td className="direita">{r.linha}</td>
                    <td>{r.codigoOrigem || '—'}</td>
                    <td>{r.nome || '—'}</td>
                    <td>{r.projeto ? <span className={estilos.ok}>✓ Pronta</span> : <span className={estilos.erro}>✗ Com erro</span>}</td>
                    <td>
                      {[...r.erros.map((e) => ['erro', e] as const), ...r.avisos.map((a) => ['aviso', a] as const)].length === 0 ? (
                        '—'
                      ) : (
                        <ul className={estilos.mensagens}>
                          {r.erros.map((e) => (
                            <li key={e} className={estilos.erro}>
                              {e}
                            </li>
                          ))}
                          {r.avisos.map((a) => (
                            <li key={a} className={estilos.aviso}>
                              {a}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={estilos.acoesImportar}>
            <button
              type="button"
              className="botao"
              onClick={() => {
                setPrevia(null);
                if (arquivoRef.current) arquivoRef.current.value = '';
              }}
              disabled={ocupado !== null}
            >
              Escolher outro arquivo
            </button>
            <button type="button" className="botao botao-primario" onClick={() => void importar()} disabled={!validas.length || ocupado !== null}>
              {ocupado === 'importando' ? 'Importando…' : `Importar ${validas.length} projeto(s)`}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
