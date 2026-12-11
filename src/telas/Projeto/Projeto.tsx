import { Link, NavLink, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { useParametros } from '../../app/ParametrosProvider';
import { useCarregar } from '../../app/useCarregar';
import { Aviso } from '../../componentes/Aviso';
import { EtiquetaPorte, SeloSemaforo, SeloStatus } from '../../componentes/Selos';
import {
  listarCondicoes,
  listarEventos,
  listarPareceres,
  listarVersoes,
  obterProjeto,
  type Condicao,
  type Evento,
  type Parecer,
  type Projeto as ProjetoBanco,
  type Versao,
} from '../../dados/projetos';
import { listarAnexos, type Anexo } from '../../dados/anexos';
import { listarAvaliacoes, type AvaliacaoEconomica } from '../../dados/avaliacoes';
import { formatarMoeda } from '../../dominio/formatos';
import { corteProximo, NOME_PORTE } from '../../dominio/porte';
import estilos from './Projeto.module.css';

export interface DadosProjeto {
  projeto: ProjetoBanco;
  versoes: Versao[];
  pareceres: Parecer[];
  condicoes: Condicao[];
  eventos: Evento[];
  anexos: Anexo[];
  /** Cálculos do motor econômico salvos, do mais recente para o mais antigo. */
  avaliacoes: AvaliacaoEconomica[];
}

export interface ContextoProjeto extends DadosProjeto {
  recarregar: () => void;
}

async function carregarProjeto(id: string): Promise<DadosProjeto> {
  const [projeto, versoes, pareceres, condicoes, eventos, anexos, avaliacoes] = await Promise.all([
    obterProjeto(id),
    listarVersoes(id),
    listarPareceres(id),
    listarCondicoes(id),
    listarEventos(id),
    listarAnexos(id),
    listarAvaliacoes(id),
  ]);
  return { projeto, versoes, pareceres, condicoes, eventos, anexos, avaliacoes };
}

export function useProjeto(): ContextoProjeto {
  return useOutletContext<ContextoProjeto>();
}

const ABAS = [
  { para: '', rotulo: 'Resumo', fim: true },
  { para: 'ficha', rotulo: 'Ficha-perfil' },
  { para: 'proposta', rotulo: 'Proposta madura' },
  { para: 'avaliacao', rotulo: 'Avaliação econômica' },
  { para: 'parecer', rotulo: 'Parecer' },
  { para: 'historico', rotulo: 'Histórico e anexos' },
];

/** Página do projeto: cabeçalho (nome, órgão, porte, status, semáforo) + abas. */
export function Projeto() {
  const { id = '' } = useParams();
  const { cortes } = useParametros();
  const { dados, erro, recarregar } = useCarregar(`projeto:${id}`, () => carregarProjeto(id));

  if (!dados) {
    return erro ? (
      <Aviso tipo="erro" acao={{ rotulo: 'Tentar de novo', aoClicar: recarregar }}>
        {erro}
      </Aviso>
    ) : (
      <p role="status">Carregando projeto…</p>
    );
  }

  const { projeto } = dados;
  const pendentes = dados.condicoes.filter((c) => c.situacao !== 'cumprida').length;
  // A proposta madura vale só para médios e grandes (ou aparece se já houver proposta enviada)
  const mostraProposta =
    projeto.porte === 'medio' || projeto.porte === 'grande' || dados.versoes.some((v) => v.fase === 'proposta');
  const abas = ABAS.filter((a) => a.para !== 'proposta' || mostraProposta);

  return (
    <article className={estilos.tela} aria-labelledby="titulo-tela">
      <p className={estilos.migalha}>
        <Link to="/projetos">Banco de Projetos</Link> / {projeto.nome}
      </p>
      <header className={estilos.cabecalho}>
        <div className={estilos.titulo}>
          <h1 id="titulo-tela" className="titulo-tela">
            {projeto.nome}
          </h1>
          <p className={estilos.orgao}>
            {projeto.orgao}
            {projeto.eixo ? ` · ${projeto.eixo}` : ''}
            {projeto.teste_retroativo ? ' · Teste retroativo' : ''}
          </p>
        </div>
        <dl className={estilos.indicadores}>
          <div>
            <dt className="rotulo">Status</dt>
            <dd>
              <SeloStatus status={projeto.status} />
            </dd>
          </div>
          <div>
            <dt className="rotulo">Porte</dt>
            <dd className={estilos.porte}>
              <EtiquetaPorte porte={projeto.porte} corteProximo={corteProximo(projeto.valor_estimado, cortes)} />
              {projeto.porte && <span>{NOME_PORTE[projeto.porte]}</span>}
            </dd>
          </div>
          <div>
            <dt className="rotulo">Valor estimado</dt>
            <dd className="numero">{formatarMoeda(projeto.valor_estimado)}</dd>
          </div>
          <div>
            <dt className="rotulo">Semáforo</dt>
            <dd>
              <SeloSemaforo semaforo={projeto.semaforo_atual} />
            </dd>
          </div>
        </dl>
      </header>

      <nav className={estilos.abas} aria-label="Seções do projeto">
        {abas.map((a) => (
          <NavLink
            key={a.para}
            to={a.para}
            end={a.fim}
            className={({ isActive }) => [estilos.aba, isActive && estilos.abaAtiva].filter(Boolean).join(' ')}
          >
            {a.rotulo}
            {a.para === '' && pendentes > 0 && (
              <span className={estilos.contador} title="Condições em aberto">
                {pendentes}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <Outlet context={{ ...dados, recarregar } satisfies ContextoProjeto} />
    </article>
  );
}
