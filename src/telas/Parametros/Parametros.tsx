import { Fragment, useState, type FormEvent } from 'react';
import { useParametros } from '../../app/ParametrosProvider';
import { useCarregar } from '../../app/useCarregar';
import { Aviso } from '../../componentes/Aviso';
import { CampoNumero } from '../../componentes/Campo';
import { mensagemDeErro } from '../../dados/cliente';
import { criarVigencia, listarHistoricoParametros, type LinhaParametro } from '../../dados/parametros';
import { formatarData, formatarDataHora, hojeISO } from '../../dominio/formatos';
import {
  CATALOGO,
  definicao,
  resumoValor,
  validarComVigentes,
  validarParametro,
  type DefinicaoParametro,
  type GrupoParametro,
} from '../../dominio/parametrosEdicao';
import estilos from './Parametros.module.css';

const GRUPOS: GrupoParametro[] = ['Porte e carteira', 'Listas', 'Motor econômico', 'Outros'];

/** Tela Parâmetros: valores vigentes, histórico e "Nova vigência" (nunca edita uma linha existente). */
export function Parametros() {
  const parametros = useParametros();
  const historico = useCarregar('historico-parametros', listarHistoricoParametros);
  const [editando, setEditando] = useState<string | null>(null);
  const [abertoHistorico, setAbertoHistorico] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const linhas = historico.dados ?? [];
  const hoje = hojeISO();
  const chaves = [...new Set([...CATALOGO.map((d) => d.chave), ...linhas.map((l) => l.chave)])];
  const vigenteDe = (chave: string) => linhas.find((l) => l.chave === chave && l.inicio_vigencia <= hoje);
  const futuraDe = (chave: string) => linhas.filter((l) => l.chave === chave && l.inicio_vigencia > hoje);

  return (
    <section className={estilos.tela} aria-labelledby="titulo-tela">
      <h1 id="titulo-tela" className="titulo-tela">
        Parâmetros
      </h1>
      <p className={estilos.descricao}>
        Valores usados nas regras e no motor econômico. Nada é editado: cada mudança cria uma <strong>nova vigência</strong>, com
        data de início e fonte, e o histórico fica guardado.
      </p>

      {aviso && <Aviso tipo="sucesso">{aviso}</Aviso>}
      {historico.erro && (
        <Aviso tipo="erro" acao={{ rotulo: 'Tentar de novo', aoClicar: historico.recarregar }}>
          {historico.erro}
        </Aviso>
      )}
      {!historico.dados && !historico.erro && <p role="status">Carregando parâmetros…</p>}

      {historico.dados &&
        GRUPOS.map((grupo) => {
          const doGrupo = chaves.map(definicao).filter((d) => d.grupo === grupo);
          if (doGrupo.length === 0) return null;
          return (
            <section key={grupo} className={estilos.grupo} aria-label={grupo}>
              <h2 className="titulo-secao">{grupo}</h2>
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Parâmetro</th>
                    <th scope="col">Valor vigente</th>
                    <th scope="col">Desde</th>
                    <th scope="col">Fonte</th>
                    <th scope="col">
                      <span className="so-leitor">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {doGrupo.map((d) => {
                    const vigente = vigenteDe(d.chave);
                    const futuras = futuraDe(d.chave);
                    const todas = linhas.filter((l) => l.chave === d.chave);
                    return (
                      <Fragment key={d.chave}>
                        <tr>
                          <th scope="row" className={estilos.nome}>
                            {d.rotulo}
                            {d.ajuda && <span className={estilos.ajuda}>{d.ajuda}</span>}
                          </th>
                          <td className={estilos.valor}>
                            {vigente ? resumoValor(d.tipo, vigente.valor) : '—'}
                            {futuras.length > 0 && (
                              <span className={estilos.futura}>
                                Nova vigência a partir de {formatarData(futuras[futuras.length - 1]!.inicio_vigencia)}
                              </span>
                            )}
                          </td>
                          <td className="numero">{vigente ? formatarData(vigente.inicio_vigencia) : '—'}</td>
                          <td className={estilos.fonte}>{vigente?.fonte ?? '—'}</td>
                          <td className={estilos.acoes}>
                            <button
                              type="button"
                              className="botao botao-pequeno"
                              onClick={() => {
                                setEditando(editando === d.chave ? null : d.chave);
                                setAviso(null);
                              }}
                              aria-expanded={editando === d.chave}
                            >
                              Nova vigência
                            </button>
                            {todas.length > 1 && (
                              <button
                                type="button"
                                className="botao-link"
                                onClick={() => setAbertoHistorico(abertoHistorico === d.chave ? null : d.chave)}
                                aria-expanded={abertoHistorico === d.chave}
                              >
                                Histórico ({todas.length})
                              </button>
                            )}
                          </td>
                        </tr>
                        {abertoHistorico === d.chave && (
                          <tr>
                            <td colSpan={5}>
                              <Historico definicao={d} linhas={todas} />
                            </td>
                          </tr>
                        )}
                        {editando === d.chave && (
                          <tr>
                            <td colSpan={5}>
                              <NovaVigencia
                                definicao={d}
                                atual={vigente?.valor}
                                vigentes={parametros.brutos}
                                aoCancelar={() => setEditando(null)}
                                aoSalvar={(inicio) => {
                                  setEditando(null);
                                  setAviso(`Nova vigência de "${d.rotulo}" registrada a partir de ${formatarData(inicio)}.`);
                                  historico.recarregar();
                                  parametros.recarregar();
                                }}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </section>
          );
        })}
    </section>
  );
}

function Historico({ definicao: d, linhas }: { definicao: DefinicaoParametro; linhas: LinhaParametro[] }) {
  return (
    <ol className={estilos.historico}>
      {linhas.map((l) => (
        <li key={l.id}>
          <strong className="numero">{formatarData(l.inicio_vigencia)}</strong> · {resumoValor(d.tipo, l.valor)}
          <span className={estilos.ajuda}>
            {l.fonte ?? 'sem fonte'} · registrado por {l.criado_por} em {formatarDataHora(l.criado_em)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function NovaVigencia({
  definicao: d,
  atual,
  vigentes,
  aoCancelar,
  aoSalvar,
}: {
  definicao: DefinicaoParametro;
  atual: unknown;
  vigentes: Record<string, unknown>;
  aoCancelar: () => void;
  aoSalvar: (inicio: string) => void;
}) {
  const [valor, setValor] = useState<unknown>(() => structuredClone(atual ?? valorVazio(d)));
  const [inicio, setInicio] = useState(hojeISO());
  const [fonte, setFonte] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const problema = validarParametro(d.tipo, valor) ?? validarComVigentes(d.chave, valor, vigentes);
    if (problema) return setErro(problema);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) return setErro('Informe a data de início da vigência.');
    if (!fonte.trim()) return setErro('Informe a fonte (norma, deliberação ou estudo que justifica o valor).');
    setSalvando(true);
    setErro(null);
    try {
      await criarVigencia(d.chave, valor, inicio, fonte);
      aoSalvar(inicio);
    } catch (err) {
      setErro(mensagemDeErro(err));
      setSalvando(false);
    }
  }

  return (
    <form className={estilos.editor} onSubmit={(e) => void salvar(e)} noValidate>
      <EditorValor definicao={d} valor={valor} aoMudar={setValor} />
      <div className={estilos.linha}>
        <div className={estilos.campo}>
          <label htmlFor={`inicio-${d.chave}`} className="rotulo">
            Início da vigência
          </label>
          <input id={`inicio-${d.chave}`} type="date" className="entrada" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </div>
        <div className={`${estilos.campo} ${estilos.largo}`}>
          <label htmlFor={`fonte-${d.chave}`} className="rotulo">
            Fonte
          </label>
          <input
            id={`fonte-${d.chave}`}
            className="entrada"
            value={fonte}
            onChange={(e) => setFonte(e.target.value)}
            placeholder="Ex.: Deliberação do CGIP de 10/12/2026"
          />
        </div>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className={estilos.botoes}>
        <button type="button" className="botao" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </button>
        <button type="submit" className="botao botao-primario" disabled={salvando}>
          {salvando ? 'Registrando…' : 'Registrar nova vigência'}
        </button>
      </div>
    </form>
  );
}

function valorVazio(d: DefinicaoParametro): unknown {
  switch (d.tipo) {
    case 'pesos':
      return { estrategica: 0, economica: 0, financeira: 0, gerencial: 0 };
    case 'lista':
    case 'serieCarbono':
      return [];
    case 'faixasTir':
      return { inviavel_abaixo: 0, viavel_acima: 0 };
    case 'mapaFatores':
      return {};
    default:
      return null;
  }
}

/** Editor do valor conforme o tipo do parâmetro. */
function EditorValor({ definicao: d, valor, aoMudar }: { definicao: DefinicaoParametro; valor: unknown; aoMudar: (v: unknown) => void }) {
  const id = `valor-${d.chave}`;
  switch (d.tipo) {
    case 'moeda':
    case 'numero':
      return (
        <div className={estilos.campo}>
          <label htmlFor={id} className="rotulo">
            {d.rotulo}
          </label>
          <CampoNumero id={id} valor={(valor as number | null) ?? null} aoMudar={aoMudar} moeda={d.tipo === 'moeda'} casas={5} />
        </div>
      );
    case 'percentual':
      return (
        <div className={estilos.campo}>
          <label htmlFor={id} className="rotulo">
            {d.rotulo} (%)
          </label>
          <CampoNumero
            id={id}
            valor={valor === null ? null : Math.round(Number(valor) * 1e6) / 1e4}
            aoMudar={(n) => aoMudar(n === null ? null : n / 100)}
            casas={4}
          />
        </div>
      );
    case 'pesos': {
      const v = valor as Record<string, number>;
      const dims = [
        ['estrategica', 'Estratégica'],
        ['economica', 'Econômica'],
        ['financeira', 'Financeira'],
        ['gerencial', 'Gerencial'],
      ] as const;
      const total = dims.reduce((t, [k]) => t + (v[k] ?? 0), 0);
      return (
        <div className={estilos.linha}>
          {dims.map(([k, rotulo]) => (
            <div key={k} className={estilos.campo}>
              <label htmlFor={`${id}-${k}`} className="rotulo">
                {rotulo} (%)
              </label>
              <CampoNumero
                id={`${id}-${k}`}
                valor={Math.round((v[k] ?? 0) * 1e4) / 100}
                aoMudar={(n) => aoMudar({ ...v, [k]: (n ?? 0) / 100 })}
                casas={2}
              />
            </div>
          ))}
          <p className={estilos.total}>
            Soma: <strong>{(total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%</strong>
          </p>
        </div>
      );
    }
    case 'lista':
      return (
        <div className={estilos.campo}>
          <label htmlFor={id} className="rotulo">
            {d.rotulo} · um item por linha
          </label>
          <textarea
            id={id}
            className="entrada"
            rows={8}
            defaultValue={(valor as string[]).join('\n')}
            onChange={(e) => aoMudar(e.target.value.split('\n').map((l) => l.trim()).filter(Boolean))}
          />
        </div>
      );
    case 'faixasTir': {
      const v = valor as { inviavel_abaixo: number; viavel_acima: number };
      return (
        <div className={estilos.linha}>
          {(
            [
              ['inviavel_abaixo', 'Inviável abaixo de (%)'],
              ['viavel_acima', 'Viável acima de (%)'],
            ] as const
          ).map(([k, rotulo]) => (
            <div key={k} className={estilos.campo}>
              <label htmlFor={`${id}-${k}`} className="rotulo">
                {rotulo}
              </label>
              <CampoNumero
                id={`${id}-${k}`}
                valor={Math.round(v[k] * 1e6) / 1e4}
                aoMudar={(n) => aoMudar({ ...v, [k]: (n ?? 0) / 100 })}
                casas={4}
              />
            </div>
          ))}
        </div>
      );
    }
    case 'serieCarbono': {
      const v = valor as [number, number][];
      return (
        <div className={estilos.campo}>
          <span className="rotulo">{d.rotulo}</span>
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Ano</th>
                <th scope="col" className="direita">
                  R$/tCO2e
                </th>
                <th scope="col">
                  <span className="so-leitor">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {v.map(([ano, preco], i) => (
                <tr key={i}>
                  <td>
                    <CampoNumero id={`${id}-a${i}`} valor={ano} aoMudar={(n) => aoMudar(v.map((p, j) => (j === i ? [n ?? 0, p[1]] : p)))} casas={0} />
                  </td>
                  <td>
                    <CampoNumero id={`${id}-p${i}`} valor={preco} aoMudar={(n) => aoMudar(v.map((p, j) => (j === i ? [p[0], n ?? 0] : p)))} casas={2} />
                  </td>
                  <td>
                    <button type="button" className="botao-link" onClick={() => aoMudar(v.filter((_, j) => j !== i))}>
                      Remover
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <button type="button" className="botao botao-pequeno" onClick={() => aoMudar([...v, [(v.at(-1)?.[0] ?? 2025) + 5, 0]])}>
              Adicionar ano
            </button>
          </div>
        </div>
      );
    }
    case 'mapaFatores': {
      const entradas = Object.entries(valor as Record<string, number>);
      const atualizar = (novas: [string, number][]) => aoMudar(Object.fromEntries(novas));
      return (
        <div className={estilos.campo}>
          <span className="rotulo">{d.rotulo}</span>
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Categoria</th>
                <th scope="col" className="direita">
                  Fator
                </th>
              </tr>
            </thead>
            <tbody>
              {entradas.map(([categoria, fator], i) => (
                <tr key={categoria}>
                  <td>{categoria}</td>
                  <td className={estilos.fator}>
                    <CampoNumero
                      id={`${id}-${i}`}
                      valor={fator}
                      aoMudar={(n) => atualizar(entradas.map(([k, f], j) => [k, j === i ? (n ?? 0) : f]))}
                      casas={5}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'json':
      return (
        <div className={estilos.campo}>
          <label htmlFor={id} className="rotulo">
            Valor (JSON)
          </label>
          <textarea
            id={id}
            className="entrada"
            rows={6}
            defaultValue={JSON.stringify(valor, null, 2)}
            onChange={(e) => {
              try {
                aoMudar(JSON.parse(e.target.value));
              } catch {
                aoMudar(undefined);
              }
            }}
          />
        </div>
      );
  }
}
