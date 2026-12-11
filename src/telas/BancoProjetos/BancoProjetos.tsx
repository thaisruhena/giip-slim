import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useParametros } from '../../app/ParametrosProvider';
import { useCarregar } from '../../app/useCarregar';
import { Aviso } from '../../componentes/Aviso';
import { EtiquetaPorte, SeloSemaforo, SeloStatus } from '../../componentes/Selos';
import { mensagemDeErro } from '../../dados/cliente';
import { criarExemploProtasio } from '../../dados/exemplo';
import { baixarCsv, baixarJson, baixarXlsx, linhasParaCsv } from '../../dados/exportar';
import { carregarBackupGeral, carregarTabelasPowerBI } from '../../dados/painel';
import { ImportarPlanilha } from './ImportarPlanilha';
import { parametrosDoMotor } from '../../motor/parametros';
import { listarProjetos, ultimaMudancaDeStatus } from '../../dados/projetos';
import { linhasExportacao, nomeArquivoExportacao } from '../../dominio/exportacao';
import { diasDesde, formatarMoeda, hojeISO } from '../../dominio/formatos';
import { corteProximo, NOME_PORTE, PORTES, type Porte } from '../../dominio/porte';
import { NOME_SEMAFORO, type Semaforo } from '../../dominio/semaforo';
import { NOME_STATUS, STATUS, type Status } from '../../dominio/status';
import estilos from './BancoProjetos.module.css';

async function carregar() {
  const [projetos, mudancas] = await Promise.all([listarProjetos(), ultimaMudancaDeStatus()]);
  return { projetos, mudancas };
}

/** Remove acentos e caixa para a busca. */
const simplificar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

// "ativos" = todos menos arquivados (arquivar tira o projeto das listas de trabalho)
type FiltroStatus = Status | 'ativos' | 'todos';

export function BancoProjetos() {
  const parametros = useParametros();
  const { dados, erro, carregando, recarregar } = useCarregar('banco-projetos', carregar);
  const navegar = useNavigate();
  const [exemplo, setExemplo] = useState<{ ocupado: boolean; erro: string | null }>({ ocupado: false, erro: null });
  const [importando, setImportando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  async function exportarGeral(tipo: 'powerbi' | 'backup') {
    setAviso(null);
    try {
      const hoje = hojeISO();
      if (tipo === 'backup') {
        baixarJson({ gerado_em: new Date().toISOString(), tabelas: await carregarBackupGeral() }, `giip-slim-backup-${hoje}.json`);
        setAviso({ tipo: 'sucesso', texto: 'Backup geral baixado (JSON). Os arquivos anexados ficam no armazenamento do Supabase e não entram no backup.' });
      } else {
        const tabelas = await carregarTabelasPowerBI();
        for (const [nome, linhas] of Object.entries(tabelas)) {
          await baixarCsv(linhasParaCsv(linhas), `powerbi-${nome}-${hoje}.csv`);
        }
        setAviso({ tipo: 'sucesso', texto: 'Tabelas para o Power BI baixadas: projetos, pareceres, condições e eventos (.csv, ligadas pelos IDs). Se o navegador perguntar, permita vários downloads.' });
      }
    } catch (e) {
      setAviso({ tipo: 'erro', texto: mensagemDeErro(e) });
    }
  }

  async function carregarExemplo() {
    setExemplo({ ocupado: true, erro: null });
    try {
      const id = await criarExemploProtasio(parametrosDoMotor(parametros.brutos));
      navegar(`/projetos/${id}/avaliacao`);
    } catch (e) {
      setExemplo({ ocupado: false, erro: mensagemDeErro(e) });
    }
  }

  const [busca, setBusca] = useState('');
  const [orgao, setOrgao] = useState('');
  const [eixo, setEixo] = useState('');
  const [porte, setPorte] = useState<Porte | ''>('');
  const [status, setStatus] = useState<FiltroStatus>('ativos');
  const [semaforo, setSemaforo] = useState<Semaforo | 'sem' | ''>('');

  const projetos = useMemo(() => dados?.projetos ?? [], [dados]);
  const [agora] = useState(() => new Date());
  const diasNaEtapa = (id: string) => diasDesde(dados?.mudancas.get(id), agora);

  // Opções de filtro: listas dos parâmetros + valores que já existem nos projetos
  const orgaos = useMemo(
    () => [...new Set([...parametros.orgaos, ...projetos.map((p) => p.orgao)])].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [parametros.orgaos, projetos],
  );
  const eixos = useMemo(
    () =>
      [...new Set([...parametros.eixos, ...projetos.map((p) => p.eixo ?? '').filter(Boolean)])].sort((a, b) =>
        a.localeCompare(b, 'pt-BR'),
      ),
    [parametros.eixos, projetos],
  );

  const filtrados = useMemo(() => {
    const termo = simplificar(busca.trim());
    return projetos.filter((p) => {
      if (termo && !simplificar(`${p.nome} ${p.orgao} ${p.codigo_origem ?? ''} ${p.eixo ?? ''}`).includes(termo)) return false;
      if (orgao && p.orgao !== orgao) return false;
      if (eixo && p.eixo !== eixo) return false;
      if (porte && p.porte !== porte) return false;
      if (status === 'ativos' && p.status === 'arquivado') return false;
      if (status !== 'ativos' && status !== 'todos' && p.status !== status) return false;
      if (semaforo === 'sem' && p.semaforo_atual !== null) return false;
      if (semaforo && semaforo !== 'sem' && p.semaforo_atual !== semaforo) return false;
      return true;
    });
  }, [projetos, busca, orgao, eixo, porte, status, semaforo]);

  const temFiltro = busca || orgao || eixo || porte || status !== 'ativos' || semaforo;

  function limparFiltros() {
    setBusca('');
    setOrgao('');
    setEixo('');
    setPorte('');
    setStatus('ativos');
    setSemaforo('');
  }

  function exportar(formato: 'xlsx' | 'csv') {
    const linhas = linhasExportacao(filtrados, diasNaEtapa);
    const nome = nomeArquivoExportacao(formato, hojeISO());
    void (formato === 'xlsx' ? baixarXlsx(linhas, nome) : baixarCsv(linhas, nome));
  }

  return (
    <section className={estilos.tela} aria-labelledby="titulo-tela">
      <header className={estilos.topo}>
        <h1 id="titulo-tela" className="titulo-tela">
          Banco de Projetos
        </h1>
        <div className={estilos.acoesTopo}>
          <button type="button" className="botao" onClick={() => setImportando(true)} aria-expanded={importando}>
            Importar planilha
          </button>
          <button
            type="button"
            className="botao"
            onClick={() => void carregarExemplo()}
            disabled={exemplo.ocupado}
            title="Cria um projeto de treinamento (teste retroativo) com o caso de referência Protásio Alves e o cálculo do motor"
          >
            {exemplo.ocupado ? 'Criando exemplo…' : 'Carregar exemplo Protásio'}
          </button>
          <Link to="/projetos/novo" className="botao botao-primario">
            Novo projeto
          </Link>
        </div>
      </header>
      {exemplo.erro && <Aviso tipo="erro">{exemplo.erro}</Aviso>}
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {importando && (
        <ImportarPlanilha
          aoFechar={() => setImportando(false)}
          aoImportar={(qtd) => {
            setImportando(false);
            setStatus('todos');
            setAviso({ tipo: 'sucesso', texto: `${qtd} projeto(s) importado(s) como teste retroativo, em Em análise · Portão 1.` });
            recarregar();
          }}
        />
      )}

      <div className={estilos.filtros} role="search">
        <div className={estilos.busca}>
          <label htmlFor="busca" className="rotulo">
            Buscar
          </label>
          <input
            id="busca"
            type="search"
            className="entrada"
            placeholder="Nome, órgão, eixo ou código de origem"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        <Filtro id="f-orgao" rotulo="Órgão" valor={orgao} aoMudar={setOrgao} opcoes={orgaos.map((o) => [o, o])} />
        <Filtro id="f-eixo" rotulo="Eixo" valor={eixo} aoMudar={setEixo} opcoes={eixos.map((e) => [e, e])} />
        <Filtro
          id="f-porte"
          rotulo="Porte"
          valor={porte}
          aoMudar={(v) => setPorte(v as Porte | '')}
          opcoes={PORTES.map((p) => [p, NOME_PORTE[p]])}
        />
        <Filtro
          id="f-status"
          rotulo="Status"
          valor={status}
          aoMudar={(v) => setStatus(v as FiltroStatus)}
          vazio={null}
          opcoes={[
            ['ativos', 'Em andamento (sem arquivados)'],
            ['todos', 'Todos'],
            ...STATUS.map((s): [string, string] => [s, NOME_STATUS[s]]),
          ]}
        />
        <Filtro
          id="f-semaforo"
          rotulo="Semáforo"
          valor={semaforo}
          aoMudar={(v) => setSemaforo(v as Semaforo | 'sem' | '')}
          opcoes={[
            ['verde', NOME_SEMAFORO.verde],
            ['amarelo', NOME_SEMAFORO.amarelo],
            ['vermelho', NOME_SEMAFORO.vermelho],
            ['sem', 'Sem parecer'],
          ]}
        />
      </div>

      <div className={estilos.barra}>
        <p className={estilos.contagem} role="status">
          {carregando && !dados
            ? 'Carregando projetos…'
            : `${filtrados.length} ${filtrados.length === 1 ? 'projeto' : 'projetos'}${temFiltro ? ' com os filtros' : ''}`}
          {temFiltro && (
            <>
              {' · '}
              <button type="button" className="botao-link" onClick={limparFiltros}>
                Limpar filtros
              </button>
            </>
          )}
        </p>
        <div className={estilos.exportar}>
          <button type="button" className="botao botao-pequeno" onClick={() => exportar('xlsx')} disabled={!filtrados.length}>
            Exportar .xlsx
          </button>
          <button type="button" className="botao botao-pequeno" onClick={() => exportar('csv')} disabled={!filtrados.length}>
            Exportar .csv
          </button>
          <details className={estilos.menuExportar}>
            <summary className="botao botao-pequeno">Mais exportações</summary>
            <div className={estilos.opcoesExportar}>
              <button type="button" onClick={() => void exportarGeral('powerbi')}>
                Tabelas para o Power BI (.csv)
              </button>
              <button type="button" onClick={() => void exportarGeral('backup')}>
                Backup geral (JSON)
              </button>
            </div>
          </details>
        </div>
      </div>

      {erro && <Aviso tipo="erro" acao={{ rotulo: 'Tentar de novo', aoClicar: recarregar }}>{erro}</Aviso>}

      {dados && projetos.length === 0 ? (
        <div className="cartao">
          <p>Nenhum projeto cadastrado ainda. Use o botão Novo projeto para começar.</p>
        </div>
      ) : (
        dados && (
          <div className={estilos.rolagem}>
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Projeto</th>
                  <th scope="col">Órgão</th>
                  <th scope="col">Porte</th>
                  <th scope="col">Status</th>
                  <th scope="col">Semáforo</th>
                  <th scope="col" className="direita">
                    Valor estimado
                  </th>
                  <th scope="col" className="direita">
                    Dias na etapa
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/projetos/${p.id}`} className={estilos.nome}>
                        {p.nome}
                      </Link>
                      {(p.eixo || p.teste_retroativo) && (
                        <span className={estilos.sub}>
                          {[p.eixo, p.teste_retroativo ? 'Teste retroativo' : null].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </td>
                    <td>{p.orgao}</td>
                    <td>
                      <EtiquetaPorte porte={p.porte} corteProximo={corteProximo(p.valor_estimado, parametros.cortes)} />
                    </td>
                    <td>
                      <SeloStatus status={p.status} />
                    </td>
                    <td>
                      <SeloSemaforo semaforo={p.semaforo_atual} curto />
                    </td>
                    <td className="direita">{formatarMoeda(p.valor_estimado)}</td>
                    <td className="direita">{diasNaEtapa(p.id) ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtrados.length === 0 && <p className={estilos.semResultado}>Nenhum projeto com esses filtros.</p>}
          </div>
        )
      )}
    </section>
  );
}

function Filtro({
  id,
  rotulo,
  valor,
  aoMudar,
  opcoes,
  vazio = 'Todos',
}: {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  opcoes: [string, string][];
  vazio?: string | null;
}) {
  return (
    <div className={estilos.filtro}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <select id={id} className="entrada" value={valor} onChange={(e) => aoMudar(e.target.value)}>
        {vazio !== null && <option value="">{vazio}</option>}
        {opcoes.map(([v, nome]) => (
          <option key={v} value={v}>
            {nome}
          </option>
        ))}
      </select>
    </div>
  );
}
