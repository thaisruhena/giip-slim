import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Aviso } from '../../componentes/Aviso';
import { DialogoStatus } from '../../componentes/DialogoStatus';
import { ListaCondicoes } from '../../componentes/ListaCondicoes';
import { SeloSemaforo } from '../../componentes/Selos';
import { condicaoVencida } from '../../dominio/condicoes';
import { formatarData, formatarMoeda, hojeISO } from '../../dominio/formatos';
import { notaPonderadaParaOrdenar } from '../../dominio/notaPonderada';
import { bloqueioDaTransicao, rotuloAcaoStatus, transicoesManuais, type Status } from '../../dominio/status';
import { DecisaoCgip } from './DecisaoCgip';
import { useProjeto } from './Projeto';
import estilos from './Projeto.module.css';

export function Resumo() {
  const { projeto, versoes, pareceres, condicoes, recarregar } = useProjeto();
  const [destino, setDestino] = useState<Status | null>(null);
  const avisoNavegacao = (useLocation().state as { aviso?: string } | null)?.aviso;

  const pendentes = condicoes.filter((c) => c.situacao !== 'cumprida');
  const vencidas = pendentes.filter((c) => condicaoVencida(c, hojeISO()));
  const ultimaVersao = versoes.find((v) => v.fase === 'perfil');
  const ultimaProposta = versoes.find((v) => v.fase === 'proposta');
  const ultimoParecer = pareceres.find((p) => p.portao === 1 && p.versao_id === ultimaVersao?.id);
  const nota = notaPonderadaParaOrdenar(projeto.nota_ponderada_atual, projeto.semaforo_atual);

  const acoes = transicoesManuais(projeto.status, { temProposta: Boolean(ultimaProposta) }).map((para) => ({
    para,
    // O motivo é pedido no diálogo; aqui só se confere o resto das regras.
    bloqueio: bloqueioDaTransicao(projeto.status, para, {
      porte: projeto.porte,
      temCondicaoPendente: pendentes.length > 0,
      motivo: 'ok',
    }),
  }));

  return (
    <div className={estilos.duasColunas}>
      <div className={estilos.secoes}>
        {avisoNavegacao && <Aviso tipo="sucesso">{avisoNavegacao}</Aviso>}
        <section className={estilos.secao} aria-labelledby="proximos-passos">
          <h2 id="proximos-passos" className="titulo-secao">
            Próximos passos
          </h2>
          <ProximosPassos status={projeto.status} temParecer={Boolean(ultimoParecer)} temPendentes={pendentes.length > 0} />
          {vencidas.length > 0 && (
            <Aviso tipo="erro">
              {vencidas.length === 1 ? '1 condição vencida.' : `${vencidas.length} condições vencidas.`} Cobre o
              responsável no órgão ou registre a evidência.
            </Aviso>
          )}
        </section>

        {projeto.status === 'aguardando_cgip' && (
          <section className={estilos.secao} aria-labelledby="decisao-cgip">
            <h2 id="decisao-cgip" className="titulo-secao">
              Decisão do CGIP
            </h2>
            <DecisaoCgip projetoId={projeto.id} aoRegistrar={recarregar} />
          </section>
        )}

        <section className={estilos.secao} aria-labelledby="condicoes-abertas">
          <h2 id="condicoes-abertas" className="titulo-secao">
            Condições em aberto
          </h2>
          <ListaCondicoes condicoes={condicoes} soPendentes aoAtualizar={recarregar} />
        </section>

        {acoes.length > 0 && (
          <section className={estilos.secao} aria-labelledby="mudar-status">
            <h2 id="mudar-status" className="titulo-secao">
              Mudar status
            </h2>
            <div className={estilos.acoes}>
              {acoes.map(({ para, bloqueio }) => (
                <button
                  key={para}
                  type="button"
                  className={`botao ${para === 'arquivado' ? 'botao-perigo' : ''}`}
                  onClick={() => setDestino(para)}
                  disabled={Boolean(bloqueio)}
                  title={bloqueio ?? undefined}
                >
                  {rotuloAcaoStatus(projeto.status, para)}
                </button>
              ))}
            </div>
            {acoes.some((a) => a.bloqueio) && (
              <p className={estilos.texto2}>{acoes.find((a) => a.bloqueio)?.bloqueio}</p>
            )}
          </section>
        )}
      </div>

      <aside className="cartao">
        <dl className={estilos.dados}>
          <div>
            <dt className="rotulo">Valor estimado</dt>
            <dd className="numero">{formatarMoeda(projeto.valor_estimado)}</dd>
          </div>
          <div>
            <dt className="rotulo">Custeio anual</dt>
            <dd className="numero">{formatarMoeda(projeto.custeio_anual_estimado)}</dd>
          </div>
          <div>
            <dt className="rotulo">Último parecer</dt>
            <dd>
              <SeloSemaforo semaforo={projeto.semaforo_atual} />
            </dd>
          </div>
          <div>
            <dt className="rotulo">Nota ponderada</dt>
            <dd className="numero">{nota === null ? '—' : nota.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</dd>
          </div>
          <div>
            <dt className="rotulo">Ficha enviada</dt>
            <dd>{ultimaVersao ? `Versão ${ultimaVersao.numero} · ${formatarData(ultimaVersao.enviada_em)}` : 'Ainda não'}</dd>
          </div>
          <div>
            <dt className="rotulo">Proposta enviada</dt>
            <dd>{ultimaProposta ? `Versão ${ultimaProposta.numero} · ${formatarData(ultimaProposta.enviada_em)}` : '—'}</dd>
          </div>
          <div>
            <dt className="rotulo">Potencial de PPP</dt>
            <dd>
              {projeto.potencial_ppp === null
                ? '—'
                : projeto.potencial_ppp
                  ? 'Sim · enviar à Secretaria de Parcerias'
                  : 'Não'}
            </dd>
          </div>
          <div>
            <dt className="rotulo">Regiões funcionais</dt>
            <dd>{projeto.regioes_funcionais.join(', ') || '—'}</dd>
          </div>
          <div>
            <dt className="rotulo">Origem dos recursos</dt>
            <dd>{projeto.origem_recurso.join(', ') || '—'}</dd>
          </div>
          <div>
            <dt className="rotulo">Código de origem</dt>
            <dd>{projeto.codigo_origem || '—'}</dd>
          </div>
          <div>
            <dt className="rotulo">Cadastrado em</dt>
            <dd>{formatarData(projeto.criado_em)}</dd>
          </div>
        </dl>
      </aside>

      {destino && (
        <DialogoStatus
          projetoId={projeto.id}
          de={projeto.status}
          para={destino}
          aoFechar={() => setDestino(null)}
          aoConcluir={() => {
            setDestino(null);
            recarregar();
          }}
        />
      )}
    </div>
  );
}

function ProximosPassos({ status, temParecer, temPendentes }: { status: Status; temParecer: boolean; temPendentes: boolean }) {
  switch (status) {
    case 'rascunho':
      return (
        <p>
          Preencha a <Link to="ficha">ficha-perfil</Link> e envie para o Portão 1. A ficha pode ser salva incompleta.
        </p>
      );
    case 'analise_p1':
      return temParecer ? (
        <p>
          Parecer do Portão 1 registrado. Confirme o próximo status na aba <Link to="parecer">Parecer</Link>.
        </p>
      ) : (
        <p>
          A ficha está em análise. Registre o <Link to="parecer">parecer do Portão 1</Link>.
        </p>
      );
    case 'reformulacao':
      return (
        <p>
          Em reformulação. Volte à fase em que o projeto estava (rascunho da ficha ou estudos da proposta) para enviar uma nova
          versão.
        </p>
      );
    case 'estudos':
      return (
        <p>
          Liberado para estudos. Prepare a <Link to="proposta">proposta madura</Link> e envie para o Portão 2.
          {temPendentes && ' As condições em aberto precisam ser cumpridas antes do envio.'}
        </p>
      );
    case 'analise_p2':
      return (
        <p>
          A proposta está em análise. Registre o <Link to="parecer">parecer do Portão 2</Link>.
        </p>
      );
    case 'revisao_independente':
      return (
        <p>
          Projeto grande em revisão independente: outro analista registra as notas sem ver as do analista, na aba{' '}
          <Link to="parecer">Parecer</Link>.
        </p>
      );
    case 'aguardando_cgip':
      return <p>Parecer do Portão 2 concluído. Registre abaixo a decisão do CGIP.</p>;
    case 'carteira':
      return (
        <p>
          Projeto na carteira priorizada. Quando entrar no orçamento, registre a entrada na LOA.
          {temPendentes && ' As condições em aberto precisam ser cumpridas antes.'}
        </p>
      );
    case 'loa':
      return <p>Projeto na LOA. Ao concluir a obra, arquive com o motivo.</p>;
    case 'arquivado':
      return <p>Projeto arquivado. Pode ser reaberto, com motivo.</p>;
  }
}
