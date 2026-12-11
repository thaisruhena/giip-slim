import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useParametros } from '../../app/ParametrosProvider';
import { useCarregar } from '../../app/useCarregar';
import { Aviso } from '../../componentes/Aviso';
import { CampoNumero } from '../../componentes/Campo';
import { EtiquetaPorte, SeloSemaforo } from '../../componentes/Selos';
import { mensagemDeErro } from '../../dados/cliente';
import { baixarXlsx } from '../../dados/exportar';
import { carregarDadosPainel, registrarAjusteCarteira } from '../../dados/painel';
import { ajusteDoEvento, desembolsoPorAno, ordenarCarteira, simularOrcamento, type ItemFila } from '../../dominio/carteira';
import { formatarData, formatarMoeda, formatarNumero, hojeISO } from '../../dominio/formatos';
import { NOME_PORTE } from '../../dominio/porte';
import { NOME_SEMAFORO } from '../../dominio/semaforo';
import { projetosDaCarteira, type ProjetoComCusteio } from './dadosCarteira';
import estilos from './Carteira.module.css';

/** Carteira priorizada: fila, simulação de orçamento pelo acumulado do cronograma e ajuste manual. */
export function Carteira() {
  const { fontes } = useParametros();
  const { dados, erro, recarregar } = useCarregar('carteira', carregarDadosPainel);
  const anoAtual = Number(hojeISO().slice(0, 4));

  const [primeiroAno, setPrimeiroAno] = useState(anoAtual);
  const [fonte, setFonte] = useState('');
  const [orcamento, setOrcamento] = useState<Map<number, number>>(new Map());
  const [qtdAnos, setQtdAnos] = useState(5);
  const [movendo, setMovendo] = useState<string | null>(null);

  const fila = useMemo(() => {
    if (!dados) return [];
    const ids = new Set(dados.projetos.filter((p) => p.status === 'carteira' && !p.teste_retroativo).map((p) => p.id));
    const ajustes = dados.eventos.map(ajusteDoEvento).filter((a): a is NonNullable<typeof a> => a !== null);
    return ordenarCarteira(projetosDaCarteira(dados, ids, anoAtual), ajustes);
  }, [dados, anoAtual]);

  const anos = Array.from({ length: qtdAnos }, (_, i) => primeiroAno + i);
  const temOrcamento = [...orcamento.values()].some((v) => v > 0);
  const simulacao = useMemo(
    () => (temOrcamento ? simularOrcamento(fila, orcamento, primeiroAno, fonte || null) : null),
    [fila, orcamento, primeiroAno, fonte, temOrcamento],
  );

  function exportar() {
    const linhas = fila.map((f) => {
      const d = desembolsoPorAno(f.projeto, primeiroAno);
      return {
        'Posição': f.posicao,
        'Posição automática': f.posicaoAutomatica,
        'Projeto': f.projeto.nome,
        'Órgão': f.projeto.orgao,
        'Porte': f.projeto.porte ? NOME_PORTE[f.projeto.porte] : '',
        'Semáforo': f.projeto.semaforo ? NOME_SEMAFORO[f.projeto.semaforo] : '',
        'Nota ponderada': f.projeto.notaPonderada,
        'IVAN': f.projeto.ivan,
        'Valor estimado (R$)': f.projeto.valor,
        ...Object.fromEntries(anos.map((a) => [`Desembolso ${a} (R$)`, d.get(a) ?? null])),
        'Simulação': !simulacao ? '' : simulacao.foraDaFonte.has(f.projeto.id) ? 'Fora da fonte' : simulacao.cabe.get(f.projeto.id) ? 'Cabe' : 'Não cabe',
        'Ajuste manual': f.ajuste ? `Posição ${f.ajuste.posicao}: ${f.ajuste.justificativa} (${f.ajuste.autor}, ${formatarData(f.ajuste.criadoEm)})` : '',
      };
    });
    void baixarXlsx(linhas, `carteira-priorizada-${hojeISO()}.xlsx`);
  }

  return (
    <section className={estilos.tela} aria-labelledby="titulo-tela">
      <header className={estilos.topo}>
        <h1 id="titulo-tela" className="titulo-tela">
          Carteira priorizada
        </h1>
        <button type="button" className="botao" onClick={exportar} disabled={!fila.length}>
          Exportar .xlsx
        </button>
      </header>
      <p className={estilos.descricao}>
        Projetos em Carteira priorizada (sem os do teste retroativo). Ordem: verdes antes de amarelos, depois a nota ponderada e, nos
        grandes, o IVAN do último cálculo. Mudanças manuais de posição exigem justificativa e ficam no histórico do projeto.
      </p>

      {erro && (
        <Aviso tipo="erro" acao={{ rotulo: 'Tentar de novo', aoClicar: recarregar }}>
          {erro}
        </Aviso>
      )}
      {!dados && !erro && <p role="status">Carregando a carteira…</p>}

      {dados && (
        <>
          <section className={`cartao ${estilos.simulacao}`} aria-labelledby="titulo-simulacao">
            <h2 id="titulo-simulacao" className="titulo-secao">
              Simulação de orçamento
            </h2>
            <p className={estilos.ajuda}>
              Informe o valor disponível por ano. Seguindo a fila, um projeto "cabe" se o desembolso acumulado do cronograma não passa
              do orçamento acumulado em nenhum ano (a sobra de um ano passa para o seguinte). Quem não cabe é pulado. Projetos sem
              cronograma entram com o custo total no primeiro ano.
            </p>
            <div className={estilos.linhaSimulacao}>
              <div className={`${estilos.campo} ${estilos.campoFonte}`}>
                <label htmlFor="sim-fonte" className="rotulo">
                  Fonte
                </label>
                <select id="sim-fonte" className="entrada" value={fonte} onChange={(e) => setFonte(e.target.value)}>
                  <option value="">Todas as fontes</option>
                  {fontes.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div className={estilos.campo}>
                <label htmlFor="sim-ano" className="rotulo">
                  Primeiro ano
                </label>
                <CampoNumero id="sim-ano" valor={primeiroAno} aoMudar={(v) => v && setPrimeiroAno(v)} casas={0} agrupar={false} />
              </div>
              {anos.map((a) => (
                <div key={a} className={estilos.campo}>
                  <label htmlFor={`sim-${a}`} className="rotulo">
                    Disponível em {a}
                  </label>
                  <CampoNumero
                    id={`sim-${a}`}
                    valor={orcamento.get(a) ?? null}
                    moeda
                    casas={0}
                    aoMudar={(v) =>
                      setOrcamento((m) => {
                        const n = new Map(m);
                        if (v) n.set(a, v);
                        else n.delete(a);
                        return n;
                      })
                    }
                  />
                </div>
              ))}
              <div className={estilos.acoesAnos}>
                <button type="button" className="botao-link" onClick={() => setQtdAnos((q) => Math.min(q + 1, 15))}>
                  + ano
                </button>
                {qtdAnos > 1 && (
                  <button type="button" className="botao-link" onClick={() => setQtdAnos((q) => q - 1)}>
                    − ano
                  </button>
                )}
              </div>
            </div>
            {simulacao && (
              <p className={estilos.resumo} role="status">
                {[...simulacao.cabe.values()].filter(Boolean).length} de {simulacao.cabe.size} projeto(s) cabem
                {fonte ? ` na fonte ${fonte}` : ''}. Usado até {anos[anos.length - 1]}:{' '}
                {formatarMoeda(simulacao.porAno.filter((x) => x.ano <= anos[anos.length - 1]!).at(-1)?.usadoAcumulado ?? 0)} de{' '}
                {formatarMoeda(simulacao.porAno.filter((x) => x.ano <= anos[anos.length - 1]!).at(-1)?.disponivelAcumulado ?? 0)}.
              </p>
            )}
          </section>

          {fila.length === 0 ? (
            <div className="cartao">
              <p>Nenhum projeto em Carteira priorizada ainda.</p>
            </div>
          ) : (
            <div className={estilos.rolagem}>
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col" className="direita">
                      Posição
                    </th>
                    <th scope="col">Projeto</th>
                    <th scope="col">Porte</th>
                    <th scope="col">Semáforo</th>
                    <th scope="col" className="direita">
                      Nota
                    </th>
                    <th scope="col" className="direita">
                      IVAN
                    </th>
                    {anos.map((a) => (
                      <th key={a} scope="col" className="direita">
                        {a}
                      </th>
                    ))}
                    <th scope="col">Simulação</th>
                    <th scope="col">
                      <span className="so-leitor">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {fila.map((f) => (
                    <LinhaFila
                      key={f.projeto.id}
                      item={f}
                      anos={anos}
                      primeiroAno={primeiroAno}
                      total={fila.length}
                      situacao={
                        !simulacao
                          ? null
                          : simulacao.foraDaFonte.has(f.projeto.id)
                            ? 'fora'
                            : simulacao.cabe.get(f.projeto.id)
                              ? 'cabe'
                              : 'nao'
                      }
                      movendo={movendo === f.projeto.id}
                      aoMover={() => setMovendo(movendo === f.projeto.id ? null : f.projeto.id)}
                      aoConcluir={() => {
                        setMovendo(null);
                        recarregar();
                      }}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function LinhaFila({
  item: f,
  anos,
  primeiroAno,
  total,
  situacao,
  movendo,
  aoMover,
  aoConcluir,
}: {
  item: ItemFila<ProjetoComCusteio>;
  anos: number[];
  primeiroAno: number;
  total: number;
  situacao: 'cabe' | 'nao' | 'fora' | null;
  movendo: boolean;
  aoMover: () => void;
  aoConcluir: () => void;
}) {
  const d = desembolsoPorAno(f.projeto, primeiroAno);
  const colunas = 8 + anos.length;
  return (
    <>
      <tr className={situacao === 'nao' ? estilos.naoCabe : situacao === 'fora' ? estilos.fora : undefined}>
        <td className="direita">
          <strong>{f.posicao}º</strong>
          {f.ajuste && (
            <span className={estilos.ajuste} title={`Ajuste manual: ${f.ajuste.justificativa}`}>
              ajustado (era {f.posicaoAutomatica}º)
            </span>
          )}
        </td>
        <td className={estilos.colProjeto}>
          <Link to={`/projetos/${f.projeto.id}`} className={estilos.nome}>
            {f.projeto.nome}
          </Link>
          <span className={estilos.sub}>
            {f.projeto.orgao} · {formatarMoeda(f.projeto.valor)}
            {f.projeto.cronograma.size === 0 && ' · sem cronograma'}
          </span>
        </td>
        <td>
          <EtiquetaPorte porte={f.projeto.porte} />
        </td>
        <td>
          <SeloSemaforo semaforo={f.projeto.semaforo} curto />
        </td>
        <td className="direita">{f.projeto.notaPonderada == null ? '—' : formatarNumero(f.projeto.notaPonderada, 1)}</td>
        <td className="direita">{f.projeto.porte === 'grande' && f.projeto.ivan != null ? formatarNumero(f.projeto.ivan, 2) : '—'}</td>
        {anos.map((a) => (
          <td key={a} className="direita">
            {d.get(a) ? formatarNumero(Math.round(d.get(a)!), 0) : '—'}
          </td>
        ))}
        <td>
          {situacao === 'cabe' && <span className={estilos.cabe}>✓ Cabe</span>}
          {situacao === 'nao' && <span className={estilos.naoCabeTexto}>✗ Não cabe</span>}
          {situacao === 'fora' && <span className={estilos.sub}>Fora da fonte</span>}
          {situacao === null && '—'}
        </td>
        <td>
          <button type="button" className="botao-link" onClick={aoMover} aria-expanded={movendo}>
            Mudar posição
          </button>
        </td>
      </tr>
      {movendo && (
        <tr>
          <td colSpan={colunas}>
            <FormAjuste projetoId={f.projeto.id} atual={f.posicao} total={total} aoConcluir={aoConcluir} />
          </td>
        </tr>
      )}
      {f.ajuste && !movendo && (
        <tr className={estilos.linhaJustificativa}>
          <td />
          <td colSpan={colunas - 1}>
            Ajuste manual para a {f.ajuste.posicao}ª posição: {f.ajuste.justificativa} ({f.ajuste.autor}, {formatarData(f.ajuste.criadoEm)})
          </td>
        </tr>
      )}
    </>
  );
}

function FormAjuste({ projetoId, atual, total, aoConcluir }: { projetoId: string; atual: number; total: number; aoConcluir: () => void }) {
  const [posicao, setPosicao] = useState<number | null>(atual);
  const [justificativa, setJustificativa] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!posicao || posicao < 1 || posicao > total) return setErro(`Informe uma posição de 1 a ${total}.`);
    if (posicao === atual) return setErro('O projeto já está nessa posição.');
    if (!justificativa.trim()) return setErro('A justificativa é obrigatória.');
    setEnviando(true);
    setErro(null);
    try {
      await registrarAjusteCarteira(projetoId, posicao, justificativa);
      aoConcluir();
    } catch (err) {
      setErro(mensagemDeErro(err));
      setEnviando(false);
    }
  }

  return (
    <form className={estilos.ajusteForm} onSubmit={(e) => void salvar(e)} noValidate>
      <div className={estilos.campo}>
        <label htmlFor={`pos-${projetoId}`} className="rotulo">
          Nova posição (1 a {total})
        </label>
        <CampoNumero id={`pos-${projetoId}`} valor={posicao} aoMudar={setPosicao} casas={0} agrupar={false} />
      </div>
      <div className={`${estilos.campo} ${estilos.largo}`}>
        <label htmlFor={`just-${projetoId}`} className="rotulo">
          Justificativa (obrigatória, aparece no relatório)
        </label>
        <input id={`just-${projetoId}`} className="entrada" value={justificativa} onChange={(e) => setJustificativa(e.target.value)} />
      </div>
      <button type="submit" className="botao" disabled={enviando}>
        {enviando ? 'Registrando…' : 'Registrar ajuste'}
      </button>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </form>
  );
}
