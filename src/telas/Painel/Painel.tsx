import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useParametros } from '../../app/ParametrosProvider';
import { useCarregar } from '../../app/useCarregar';
import { Aviso } from '../../componentes/Aviso';
import { CampoNumero } from '../../componentes/Campo';
import { carregarDadosPainel } from '../../dados/painel';
import { ajusteDoEvento, desembolsoPorAno, ordenarCarteira, ANOS_CUSTEIO_FUTURO } from '../../dominio/carteira';
import { formatarData, formatarMoeda, formatarMoedaCurta, formatarNumero, hojeISO } from '../../dominio/formatos';
import {
  aplicarFiltros,
  condicoesVencidas,
  dimensoesQueReprovam,
  FILTROS_VAZIOS,
  pareceresVigentes,
  projetosPorStatus,
  semaforoPorPortao,
  somarPorAno,
  tempoPorEtapa,
  type FiltrosPainel,
} from '../../dominio/painel';
import { NOME_PORTE, PORTES } from '../../dominio/porte';
import { NOME_DIMENSAO } from '../../dominio/semaforo';
import { NOME_STATUS } from '../../dominio/status';
import { projetosDaCarteira } from '../Carteira/dadosCarteira';
import estilos from './Painel.module.css';

// Cores (docs/design.md): petróleo para a série principal, cinzas para as demais, semáforo só em gráfico de semáforo.
const COR = {
  marca: '#0F4C5C',
  cinza: '#8A8F96',
  cinzaClaro: '#CFCCC4',
  verde: '#2F7A57',
  amarelo: '#B7861F',
  vermelho: '#A93E2C',
  detalhe: '#A8834E',
};
const eixoMoeda = (v: number) => formatarMoedaCurta(v).replace('R$ ', '');
const dicaMoeda = (v: unknown) => formatarMoeda(Number(v));

/** Painel: os 8 indicadores, com filtros e alternância carteira real × teste retroativo. */
export function Painel() {
  const parametros = useParametros();
  const { dados, erro, recarregar } = useCarregar('painel', carregarDadosPainel);
  const [filtros, setFiltros] = useState<FiltrosPainel>(FILTROS_VAZIOS);
  const [orcamentoAnual, setOrcamentoAnual] = useState<number | null>(null);
  const hoje = hojeISO();
  const anoAtual = Number(hoje.slice(0, 4));

  const calculos = useMemo(() => {
    if (!dados) return null;
    const projetos = aplicarFiltros(dados.projetos, filtros);
    const ids = new Set(projetos.map((p) => p.id));
    const vigentes = pareceresVigentes(dados.pareceres, ids);

    // Carteira (status Carteira priorizada) e peso futuro (Carteira + Na LOA)
    const idsCarteira = new Set(projetos.filter((p) => p.status === 'carteira').map((p) => p.id));
    const idsCusteio = new Set(projetos.filter((p) => p.status === 'carteira' || p.status === 'loa').map((p) => p.id));
    const comCusteio = projetosDaCarteira(dados, idsCusteio, anoAtual);
    const ajustes = dados.eventos.map(ajusteDoEvento).filter((a): a is NonNullable<typeof a> => a !== null);
    const fila = ordenarCarteira(comCusteio.filter((p) => idsCarteira.has(p.id)), ajustes);
    const anosCusteio = Array.from({ length: ANOS_CUSTEIO_FUTURO }, (_, i) => anoAtual + 1 + i);
    const desembolsos = fila.map((f) => desembolsoPorAno(f.projeto, anoAtual));
    const anosInvest = [...new Set([anoAtual, ...desembolsos.flatMap((d) => [...d.keys()])])].sort((a, b) => a - b);

    // Teste retroativo: sempre sobre a amostra importada, com os mesmos filtros
    const retro = aplicarFiltros(dados.projetos, { ...filtros, conjunto: 'retroativo' });
    const idsRetro = new Set(retro.map((p) => p.id));
    const vigRetro = pareceresVigentes(dados.pareceres, idsRetro);

    return {
      projetos,
      porStatus: projetosPorStatus(projetos),
      semaforo: semaforoPorPortao(vigentes),
      dimensoes: dimensoesQueReprovam(vigentes),
      tempo: tempoPorEtapa(dados.eventos, ids),
      vencidas: condicoesVencidas(dados.condicoes, ids, hoje),
      custeio: somarPorAno(comCusteio.map((p) => p.custeio), anosCusteio),
      investimento: somarPorAno(desembolsos, anosInvest),
      fila,
      retro: {
        total: retro.length,
        avaliados: new Set(vigRetro.filter((v) => v.portao === 1).map((v) => v.parecer.projeto_id)).size,
        semaforo: semaforoPorPortao(vigRetro)[1],
        dimensoes: dimensoesQueReprovam(vigRetro.filter((v) => v.portao === 1)),
      },
    };
  }, [dados, filtros, anoAtual, hoje]);

  const nomes = (lista: (string | null)[]) => [...new Set(lista.filter((x): x is string => Boolean(x)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const eixos = dados ? nomes([...parametros.eixos, ...dados.projetos.map((p) => p.eixo)]) : [];
  const orgaos = dados ? nomes([...parametros.orgaos, ...dados.projetos.map((p) => p.orgao)]) : [];
  const regioes = dados ? nomes([...parametros.regioes, ...dados.projetos.flatMap((p) => p.regioes_funcionais)]) : [];
  const origens = dados ? nomes([...parametros.fontes, ...dados.projetos.flatMap((p) => p.origem_recurso)]) : [];
  const muda = (k: keyof FiltrosPainel) => (v: string) => setFiltros((f) => ({ ...f, [k]: v }));

  return (
    <section className={estilos.tela} aria-labelledby="titulo-tela">
      <header className={estilos.topo}>
        <h1 id="titulo-tela" className="titulo-tela">
          Painel
        </h1>
        <div className={estilos.alternancia} role="group" aria-label="Conjunto de projetos">
          {(
            [
              ['real', 'Carteira real'],
              ['retroativo', 'Teste retroativo'],
            ] as const
          ).map(([v, r]) => (
            <button
              key={v}
              type="button"
              className={`${estilos.opcao} ${filtros.conjunto === v ? estilos.opcaoAtiva : ''}`}
              aria-pressed={filtros.conjunto === v}
              onClick={() => setFiltros((f) => ({ ...f, conjunto: v }))}
            >
              {r}
            </button>
          ))}
        </div>
      </header>

      <div className={estilos.filtros}>
        <Filtro id="pf-eixo" rotulo="Eixo" valor={filtros.eixo} opcoes={eixos} aoMudar={muda('eixo')} />
        <Filtro id="pf-orgao" rotulo="Órgão" valor={filtros.orgao} opcoes={orgaos} aoMudar={muda('orgao')} />
        <Filtro id="pf-porte" rotulo="Porte" valor={filtros.porte} opcoes={PORTES} nomes={NOME_PORTE} aoMudar={muda('porte')} />
        <Filtro id="pf-regiao" rotulo="Região funcional" valor={filtros.regiao} opcoes={regioes} aoMudar={muda('regiao')} />
        <Filtro id="pf-origem" rotulo="Origem do recurso" valor={filtros.origem} opcoes={origens} aoMudar={muda('origem')} />
      </div>

      {erro && (
        <Aviso tipo="erro" acao={{ rotulo: 'Tentar de novo', aoClicar: recarregar }}>
          {erro}
        </Aviso>
      )}
      {!calculos && !erro && <p role="status">Carregando o painel…</p>}

      {calculos && (
        <>
          <p className={estilos.contagem} role="status">
            {calculos.projetos.length} projeto(s) {filtros.conjunto === 'real' ? 'da carteira real' : 'do teste retroativo'} com os filtros.
          </p>

          <div className={estilos.grade}>
            <Cartao titulo="Projetos por status" ajuda="Contagem e valor somado.">
              {calculos.porStatus.length === 0 ? (
                <Vazio />
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={calculos.porStatus.map((s) => ({ ...s, nome: NOME_STATUS[s.status] }))} layout="vertical" margin={{ left: 8, right: 24 }}>
                      <CartesianGrid horizontal={false} stroke={COR.cinzaClaro} strokeDasharray="2 4" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis type="category" dataKey="nome" width={170} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(v) => [formatarNumero(Number(v), 0), 'Projetos']} />
                      <Bar dataKey="quantidade" fill={COR.marca} radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                  <p className={estilos.nota}>
                    Valor somado: {calculos.porStatus.map((s) => `${NOME_STATUS[s.status]} ${formatarMoedaCurta(s.valor)}`).join(' · ')}
                  </p>
                </>
              )}
            </Cartao>

            <Cartao titulo="Semáforo por portão" ajuda="Parecer que vale em cada portão.">
              <GraficoSemaforo
                dados={[
                  { portao: 'Portão 1', ...calculos.semaforo[1] },
                  { portao: 'Portão 2', ...calculos.semaforo[2] },
                ]}
              />
            </Cartao>

            <Cartao titulo="Dimensão que mais reprova" ajuda="Notas 0 e 1 nos pareceres que valem.">
              <GraficoDimensoes dados={calculos.dimensoes} />
            </Cartao>

            <Cartao titulo="Tempo por etapa" ajuda="Mediana de dias em cada status (inclui a etapa atual).">
              {calculos.tempo.length === 0 ? (
                <Vazio />
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={calculos.tempo.map((t) => ({ ...t, nome: NOME_STATUS[t.status] }))} layout="vertical" margin={{ left: 8, right: 24 }}>
                    <CartesianGrid horizontal={false} stroke={COR.cinzaClaro} strokeDasharray="2 4" />
                    <XAxis type="number" tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="nome" width={170} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v, _n, item) => [`${formatarNumero(Number(v), 1)} dias (${item.payload.passagens} passagem(ns))`, 'Mediana']} />
                    <Bar dataKey="mediana" fill={COR.marca} radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Cartao>

            <Cartao titulo="Condições vencidas" ajuda="Condições do amarelo com prazo passado." largo>
              {calculos.vencidas.length === 0 ? (
                <p className={estilos.nota}>Nenhuma condição vencida.</p>
              ) : (
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">Projeto</th>
                      <th scope="col">Condição</th>
                      <th scope="col">Responsável</th>
                      <th scope="col" className="direita">
                        Prazo
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {calculos.vencidas.map((c) => {
                      const p = dados!.projetos.find((x) => x.id === c.projeto_id);
                      return (
                        <tr key={c.id}>
                          <td>
                            <Link to={`/projetos/${c.projeto_id}`}>{p?.nome ?? '—'}</Link>
                          </td>
                          <td>{c.descricao}</td>
                          <td>{c.responsavel}</td>
                          <td className="direita">{formatarData(c.prazo)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </Cartao>

            <Cartao titulo="Custeio futuro acumulado" ajuda="Custeio após a entrega dos projetos em Carteira e na LOA, nos 10 anos seguintes.">
              {calculos.custeio.every((c) => c.valor === 0) ? (
                <Vazio texto="Sem custeio informado nos projetos da carteira." />
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <ComposedChart data={calculos.custeio} margin={{ left: 8, right: 16 }}>
                    <CartesianGrid vertical={false} stroke={COR.cinzaClaro} strokeDasharray="2 4" />
                    <XAxis dataKey="ano" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={eixoMoeda} tick={{ fontSize: 12 }} width={64} />
                    <Tooltip formatter={dicaMoeda} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="valor" name="Custeio do ano" fill={COR.cinza} radius={[3, 3, 0, 0]} />
                    <Line dataKey="acumulado" name="Acumulado" stroke={COR.marca} strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </Cartao>

            <Cartao titulo="Carteira × orçamento" ajuda="Investimento acumulado da carteira (cronograma; sem cronograma, no ano atual) contra o disponível.">
              <div className={estilos.orcamento}>
                <label htmlFor="painel-orcamento" className="rotulo">
                  Disponível por ano
                </label>
                <CampoNumero id="painel-orcamento" valor={orcamentoAnual} aoMudar={setOrcamentoAnual} moeda casas={0} />
              </div>
              {calculos.fila.length === 0 ? (
                <Vazio texto="Nenhum projeto em Carteira priorizada." />
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <ComposedChart
                    data={calculos.investimento.map((x, i) => ({ ...x, disponivel: orcamentoAnual ? orcamentoAnual * (i + 1) : null }))}
                    margin={{ left: 8, right: 16 }}
                  >
                    <CartesianGrid vertical={false} stroke={COR.cinzaClaro} strokeDasharray="2 4" />
                    <XAxis dataKey="ano" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={eixoMoeda} tick={{ fontSize: 12 }} width={64} />
                    <Tooltip formatter={dicaMoeda} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="acumulado" name="Investimento acumulado" fill={COR.marca} radius={[3, 3, 0, 0]} />
                    {orcamentoAnual ? <Line dataKey="disponivel" name="Disponível acumulado" stroke={COR.detalhe} strokeWidth={2} /> : null}
                  </ComposedChart>
                </ResponsiveContainer>
              )}
              <p className={estilos.nota}>
                Simulação completa, com a fila e o que cabe, na tela <Link to="/carteira">Carteira</Link>.
              </p>
            </Cartao>

            <Cartao titulo="Teste retroativo do Funrigs" ajuda="Amostra importada (Portão 1), com os mesmos filtros." largo>
              {calculos.retro.total === 0 ? (
                <Vazio texto="Nenhum projeto importado para o teste retroativo." />
              ) : (
                <div className={estilos.duas}>
                  <div>
                    <p className={estilos.nota}>
                      {calculos.retro.total} projeto(s) na amostra · {calculos.retro.avaliados} com parecer do Portão 1
                    </p>
                    <GraficoSemaforo dados={[{ portao: 'Amostra', ...calculos.retro.semaforo }]} />
                  </div>
                  <div>
                    <p className={estilos.nota}>Dimensões que falham (notas 0 e 1)</p>
                    <GraficoDimensoes dados={calculos.retro.dimensoes} />
                  </div>
                </div>
              )}
            </Cartao>
          </div>
        </>
      )}
    </section>
  );
}

function Cartao({ titulo, ajuda, largo, children }: { titulo: string; ajuda: string; largo?: boolean; children: ReactNode }) {
  return (
    <section className={`cartao ${estilos.cartao} ${largo ? estilos.largo : ''}`} aria-label={titulo}>
      <h2 className="titulo-secao">{titulo}</h2>
      <p className={estilos.nota}>{ajuda}</p>
      {children}
    </section>
  );
}

function Vazio({ texto = 'Sem dados com os filtros escolhidos.' }: { texto?: string }) {
  return <p className={estilos.vazio}>{texto}</p>;
}

function GraficoSemaforo({ dados }: { dados: { portao: string; verde: number; amarelo: number; vermelho: number }[] }) {
  if (dados.every((d) => d.verde + d.amarelo + d.vermelho === 0)) return <Vazio texto="Nenhum parecer registrado." />;
  return (
    <ResponsiveContainer width="100%" height={60 + dados.length * 50}>
      <BarChart data={dados} layout="vertical" margin={{ left: 8, right: 24 }}>
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
        <YAxis type="category" dataKey="portao" width={80} tick={{ fontSize: 12 }} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="verde" name="● Verde" stackId="s" fill={COR.verde} />
        <Bar dataKey="amarelo" name="● Amarelo" stackId="s" fill={COR.amarelo} />
        <Bar dataKey="vermelho" name="● Vermelho" stackId="s" fill={COR.vermelho} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function GraficoDimensoes({ dados }: { dados: { dimensao: keyof typeof NOME_DIMENSAO; zeros: number; uns: number }[] }) {
  if (dados.every((d) => d.zeros + d.uns === 0)) return <Vazio texto="Nenhuma nota 0 ou 1." />;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={dados.map((d) => ({ ...d, nome: NOME_DIMENSAO[d.dimensao] }))} layout="vertical" margin={{ left: 8, right: 24 }}>
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
        <YAxis type="category" dataKey="nome" width={90} tick={{ fontSize: 12 }} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="zeros" name="Nota 0" stackId="d" fill={COR.marca} />
        <Bar dataKey="uns" name="Nota 1" stackId="d" fill={COR.cinza} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function Filtro<T extends string>({
  id,
  rotulo,
  valor,
  opcoes,
  nomes,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: readonly T[];
  nomes?: Record<T, string>;
  aoMudar: (v: string) => void;
}) {
  return (
    <div className={estilos.filtro}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <select id={id} className="entrada" value={valor} onChange={(e) => aoMudar(e.target.value)}>
        <option value="">Todos</option>
        {opcoes.map((o) => (
          <option key={o} value={o}>
            {nomes ? nomes[o] : o}
          </option>
        ))}
      </select>
    </div>
  );
}
