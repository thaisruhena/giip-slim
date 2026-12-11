import { useState } from 'react';
import { PainelAnexos } from '../../componentes/PainelAnexos';
import { baixarJson } from '../../dados/exportar';
import { hojeISO } from '../../dominio/formatos';
import type { Evento, Versao } from '../../dados/projetos';
import {
  ITENS_ESTUDOS,
  NOME_ITEM_ESTUDO,
  NOME_SITUACAO_ESTUDO,
  NOME_TIPO_ALTERNATIVA,
  NOMES_CAMPOS,
  normalizarFicha,
} from '../../dominio/fichaPerfil';
import { coberturaGarantida, conferirCronograma, custeioAnualMedio } from '../../dominio/calculosProposta';
import { formatarDataHora, formatarMoeda, formatarNumero, formatarPercentual } from '../../dominio/formatos';
import { NOME_ESTAGIO, normalizarProposta } from '../../dominio/proposta';
import { NOME_PORTE, type Porte } from '../../dominio/porte';
import { NOME_SEMAFORO, type Semaforo } from '../../dominio/semaforo';
import { NOME_STATUS, type Status } from '../../dominio/status';
import { useProjeto } from './Projeto';
import estilos from './Historico.module.css';

const NOME_TIPO_EVENTO: Record<string, string> = {
  status: 'Status',
  porte: 'Porte',
  versao: 'Versão',
  parecer: 'Parecer',
  condicao: 'Condição',
  anexo: 'Anexo',
  outro: 'Outro',
};

function nomeValor(tipo: string, valor: string | null): string {
  if (!valor) return '—';
  if (tipo === 'status') return NOME_STATUS[valor as Status] ?? valor;
  if (tipo === 'porte') return NOME_PORTE[valor as Porte] ?? valor;
  if (tipo === 'parecer') return NOME_SEMAFORO[valor as Semaforo] ?? valor;
  return valor;
}

function descricaoEvento(e: Evento): string {
  if (e.tipo === 'status' && !e.de) return `Cadastrado como ${nomeValor('status', e.para)}`;
  if (e.tipo === 'status' || e.tipo === 'porte') {
    return `${nomeValor(e.tipo, e.de)} → ${nomeValor(e.tipo, e.para)}`;
  }
  if (e.tipo === 'parecer') return `Semáforo ${nomeValor('parecer', e.para)}`;
  return nomeValor(e.tipo, e.para);
}

export function Historico() {
  const { projeto, eventos, versoes, anexos, pareceres, condicoes, avaliacoes, recarregar } = useProjeto();
  const [aberta, setAberta] = useState<string | null>(null);

  return (
    <div className={estilos.tela}>
      <section className={estilos.secao} aria-labelledby="linha-do-tempo">
        <h2 id="linha-do-tempo" className="titulo-secao">
          Linha do tempo
        </h2>
        <ol className={estilos.linha}>
          {eventos.map((e) => (
            <li key={e.id} className={estilos.evento}>
              <span className={estilos.marcador} aria-hidden="true" />
              <div className={estilos.corpo}>
                <div className={estilos.topo}>
                  <span className="rotulo">{NOME_TIPO_EVENTO[e.tipo] ?? e.tipo}</span>
                  <strong>{descricaoEvento(e)}</strong>
                </div>
                {e.motivo && <p className={estilos.motivo}>{e.motivo}</p>}
                <p className={estilos.carimbo}>
                  {formatarDataHora(e.criado_em)} · {e.autor || 'sistema'}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className={estilos.inteira}>
        <button
          type="button"
          className="botao botao-pequeno"
          onClick={() =>
            baixarJson(
              { gerado_em: new Date().toISOString(), projeto, versoes, pareceres, condicoes, eventos, anexos, avaliacoes_economicas: avaliacoes },
              `projeto-${(projeto.codigo_origem || projeto.id).replace(/[^A-Za-z0-9-]+/g, '-')}-${hojeISO()}.json`,
            )
          }
        >
          Baixar projeto completo (JSON)
        </button>
      </div>

      <section className={`${estilos.secao} ${estilos.inteira}`} aria-labelledby="anexos">
        <h2 id="anexos" className="titulo-secao">
          Anexos
        </h2>
        <PainelAnexos projetoId={projeto.id} anexos={anexos} permitirEnvio={projeto.status !== 'arquivado'} aoEnviar={recarregar} />
      </section>

      <section className={estilos.secao} aria-labelledby="versoes-enviadas">
        <h2 id="versoes-enviadas" className="titulo-secao">
          Versões enviadas
        </h2>
        {versoes.length === 0 ? (
          <p className={estilos.carimbo}>Nenhuma versão enviada ainda.</p>
        ) : (
          <ul className={estilos.versoes}>
            {versoes.map((v) => (
              <li key={v.id} className="cartao">
                <div className={estilos.cabecaVersao}>
                  <div>
                    <strong>
                      {v.fase === 'perfil' ? 'Ficha-perfil' : 'Proposta madura'} · versão {v.numero}
                    </strong>
                    <p className={estilos.carimbo}>
                      Enviada em {formatarDataHora(v.enviada_em)} por {v.enviada_por}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="botao botao-pequeno"
                    aria-expanded={aberta === v.id}
                    onClick={() => setAberta(aberta === v.id ? null : v.id)}
                  >
                    {aberta === v.id ? 'Fechar' : 'Ver versão'}
                  </button>
                </div>
                {aberta === v.id && (v.fase === 'perfil' ? <VersaoCongelada versao={v} /> : <PropostaCongelada versao={v} />)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Mostra o conteúdo congelado de uma versão da ficha, só para leitura. */
function VersaoCongelada({ versao }: { versao: Versao }) {
  const id = versao.conteudo.identificacao;
  const f = normalizarFicha(versao.conteudo.campos);
  const preferida = f.alternativas.find((a) => a.id === f.preferida.id);

  const linhas: [string, string][] = [
    ['Nome', id?.nome ?? '—'],
    ['Órgão', id?.orgao ?? '—'],
    ['Eixo', id?.eixo || '—'],
    ['Regiões funcionais', id?.regioesFuncionais?.join(', ') || '—'],
    ['Municípios', id?.municipios?.join(', ') || '—'],
    ['Origem dos recursos', id?.origemRecurso?.join(', ') || '—'],
    ['Código de origem', id?.codigoOrigem || '—'],
    [
      `1. ${NOMES_CAMPOS[1]}`,
      `${f.problema.texto}\nIndicador: ${f.problema.indicador || '—'} · Valor: ${f.problema.valorBase || '—'} · Ano: ${f.problema.anoBase || '—'}`,
    ],
    [`2. ${NOMES_CAMPOS[2]}`, `${f.publico.descricao} · ${formatarNumero(f.publico.quantidade, 0)} ${f.publico.unidade}`],
    [
      `3. ${NOMES_CAMPOS[3]}`,
      `Programa ${f.ppa.programaCodigo} ${f.ppa.programaNome} · Ação ${f.ppa.acaoCodigo} ${f.ppa.acaoNome}`,
    ],
    [`4. ${NOMES_CAMPOS[4]}`, `${f.objetivo.texto}\nIndicador: ${f.objetivo.indicador || '—'} · Meta: ${f.objetivo.meta} em ${f.objetivo.anoMeta}`],
    [`5. ${NOMES_CAMPOS[5]}`, `${f.ppp.potencial ? 'Sim' : 'Não'}${f.ppp.justificativa ? ` · ${f.ppp.justificativa}` : ''}`],
    [
      `6. ${NOMES_CAMPOS[6]}`,
      f.alternativas
        .map((a) => `${NOME_TIPO_ALTERNATIVA[a.tipo]}: ${a.nome} · ${formatarMoeda(a.custo)}${a.descricao ? ` · ${a.descricao}` : ''}`)
        .join('\n'),
    ],
    [`7. ${NOMES_CAMPOS[7]}`, `${preferida?.nome ?? '—'}${f.preferida.motivo ? ` · ${f.preferida.motivo}` : ''}`],
    [`8. ${NOMES_CAMPOS[8]}`, `${formatarMoeda(f.custo.valor)} (preços de ${f.custo.ano || '—'}) · Base: ${f.custo.base || '—'}`],
    [`9. ${NOMES_CAMPOS[9]}`, `${f.fontes.lista.join(', ')}${f.fontes.observacao ? ` · ${f.fontes.observacao}` : ''}`],
    [
      `10. ${NOMES_CAMPOS[10]}`,
      `${formatarMoeda(f.custeio.valorAnual)} por ano · ${f.custeio.composicao || '—'}${f.custeio.justificativaZero ? ` · ${f.custeio.justificativaZero}` : ''}`,
    ],
    [`11. ${NOMES_CAMPOS[11]}`, `${f.responsavel.nome} · ${f.responsavel.cargo || '—'} · ${f.responsavel.contato}`],
    [
      `12. ${NOMES_CAMPOS[12]}`,
      ITENS_ESTUDOS.map(
        (i) => `${NOME_ITEM_ESTUDO[i]}: ${f.estudos.itens[i] ? NOME_SITUACAO_ESTUDO[f.estudos.itens[i]] : '—'}`,
      ).join('\n') + (f.estudos.outrosDescricao ? `\nOutros: ${f.estudos.outrosDescricao}` : ''),
    ],
  ];

  return (
    <dl className={estilos.congelada}>
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className={estilos.linhaCongelada}>
          <dt className="rotulo">{rotulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Resumo da proposta madura congelada. */
function PropostaCongelada({ versao }: { versao: Versao }) {
  const p = normalizarProposta(versao.conteudo);
  const cron = conferirCronograma(p);
  const linhas: [string, string][] = [
    ['Diagnóstico', p.estrategica.diagnostico || '—'],
    [
      'Árvore de problemas',
      `Causas: ${p.estrategica.arvore.causas.join('; ') || '—'}\nEfeitos: ${p.estrategica.arvore.efeitos.join('; ') || '—'}\nMeios: ${p.estrategica.arvore.meios.join('; ') || '—'}\nAções: ${p.estrategica.arvore.acoes.join('; ') || '—'}`,
    ],
    ['Escopo', p.estrategica.escopo || '—'],
    ['Alternativas', p.economica.alternativas.map((a) => `${a.nome} · ${formatarMoeda(a.custo)}`).join('\n') || '—'],
    ['Custo total', formatarMoeda(p.financeira.custoTotal)],
    ['Cronograma', `${p.financeira.cronograma.map((c) => `${c.ano}: ${formatarMoeda(c.valor)}`).join(' · ') || '—'}\nSoma ${formatarMoeda(cron.soma)}${cron.aviso ? ' (diferença acima de 5%)' : ''}`],
    ['Cobertura por fontes garantidas', formatarPercentual(coberturaGarantida(p))],
    ['Custeio anual médio', formatarMoeda(custeioAnualMedio(p))],
    ['Reserva para contingências', p.financeira.reservaPercentual === null ? '—' : `${formatarNumero(p.financeira.reservaPercentual, 1)}%`],
    ['Estágio e modalidade', `${p.gerencial.estagio ? NOME_ESTAGIO[p.gerencial.estagio] : '—'} · ${p.gerencial.modalidade || '—'}`],
    ['Riscos de execução', p.gerencial.riscos.map((r) => `${r.descricao} → ${r.mitigacao}`).join('\n') || '—'],
    ['Monitoramento', `${p.gerencial.monitoramento || '—'} · indicador de entrega: ${p.gerencial.indicadorEntrega || '—'}`],
  ];
  return (
    <dl className={estilos.congelada}>
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className={estilos.linhaCongelada}>
          <dt className="rotulo">{rotulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
