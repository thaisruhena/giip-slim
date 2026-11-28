import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useWatch, type Control } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useParametros } from '../../app/ParametrosProvider';
import { Aviso } from '../../componentes/Aviso';
import { Campo, CampoNumero } from '../../componentes/Campo';
import { PainelAnexos } from '../../componentes/PainelAnexos';
import { EtiquetaPorte } from '../../componentes/Selos';
import { mensagemDeErro } from '../../dados/cliente';
import { enviarProposta, salvarRascunhoProposta, type Projeto } from '../../dados/projetos';
import {
  conferirCronograma,
  coberturaGarantida,
  custeioAnualMedio,
  custeioPorAno,
  custeioSobreInvestimento,
  LIMITE_DIFERENCA_CRONOGRAMA,
  maturidade,
} from '../../dominio/calculosProposta';
import {
  ITENS_ESTUDOS,
  NOME_ITEM_ESTUDO,
  NOME_SITUACAO_ESTUDO,
  NOME_TIPO_ALTERNATIVA,
  normalizarFicha,
  SITUACOES_ESTUDO,
  TIPOS_ALTERNATIVA,
  type ItemEstudo,
} from '../../dominio/fichaPerfil';
import { formatarMoeda, formatarPercentual } from '../../dominio/formatos';
import { calcularPorte, corteProximo, NOME_PORTE } from '../../dominio/porte';
import {
  ANOS_CUSTEIO,
  bloqueioEnvioProposta,
  completudeProposta,
  ESTAGIOS_PROJETO,
  NOME_ESTAGIO,
  NOME_SITUACAO_FONTE,
  normalizarProposta,
  propostaAPartirDaFicha,
  propostaTemConteudo,
  SITUACOES_FONTE,
  type Proposta as PropostaDados,
} from '../../dominio/proposta';
import { NOME_DIMENSAO } from '../../dominio/semaforo';
import type { Versao } from '../../dados/projetos';
import { useProjeto } from './Projeto';
import base from './Ficha.module.css';
import estilos from './Proposta.module.css';

function valoresIniciais(p: Projeto, versoes: Versao[]): PropostaDados {
  if (propostaTemConteudo(p.rascunho_proposta)) return normalizarProposta(p.rascunho_proposta);
  const ficha = versoes.find((v) => v.fase === 'perfil');
  return propostaAPartirDaFicha(normalizarFicha(ficha ? ficha.conteudo.campos : p.rascunho_perfil));
}

export function Proposta() {
  const { projeto, versoes, anexos, recarregar } = useProjeto();
  const { cortes } = useParametros();
  const navegar = useNavigate();
  const editavel = projeto.status === 'estudos';
  const versaoAtual = versoes.find((v) => v.fase === 'proposta');

  const iniciais = useMemo(() => valoresIniciais(projeto, versoes), [projeto, versoes]);
  const { control, register, handleSubmit, reset, getValues, formState } = useForm<PropostaDados>({ defaultValues: iniciais });
  const valores = normalizarProposta(useWatch({ control }));

  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState<'salvando' | 'enviando' | null>(null);
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    if (!formState.isDirty) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [formState.isDirty]);

  const itensComAnexo = new Set(anexos.map((a) => a.item_checklist).filter((i): i is ItemEstudo => i !== null));
  const completude = completudeProposta(valores);
  const feitos = completude.filter((i) => i.ok).length;
  const bloqueio = bloqueioEnvioProposta(valores);
  const cronograma = conferirCronograma(valores);
  const cobertura = coberturaGarantida(valores);
  const custeioMedio = custeioAnualMedio(valores);
  const custeioRazao = custeioSobreInvestimento(valores);
  const mat = maturidade(valores, itensComAnexo);
  const portePrevisto = calcularPorte(valores.financeira.custoTotal, cortes);

  async function salvar(dados: PropostaDados) {
    setOcupado('salvando');
    setMensagem(null);
    try {
      await salvarRascunhoProposta(projeto.id, normalizarProposta(dados));
      reset(dados);
      setMensagem({ tipo: 'sucesso', texto: 'Rascunho da proposta salvo.' });
      recarregar();
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  async function enviar() {
    const dados = normalizarProposta(getValues());
    setOcupado('enviando');
    setMensagem(null);
    try {
      await salvarRascunhoProposta(projeto.id, dados);
      reset(getValues());
      const numero = await enviarProposta(projeto.id, dados, custeioAnualMedio(dados));
      setConfirmar(false);
      recarregar();
      navegar(`/projetos/${projeto.id}`, { state: { aviso: `Proposta enviada ao Portão 2 (versão ${numero}).` } });
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: mensagemDeErro(e) });
      setConfirmar(false);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <form className={base.ficha} onSubmit={handleSubmit(salvar)} noValidate>
      {!editavel && (
        <Aviso tipo="info">
          {versaoAtual ? `A versão ${versaoAtual.numero} da proposta foi enviada ao Portão 2 e está congelada. ` : ''}
          A proposta madura é editada com o projeto Em estudos (médios e grandes).
        </Aviso>
      )}

      <div className={base.barra} aria-live="polite">
        <div className={base.resumo}>
          <strong>
            Completude: {feitos} de {completude.length} itens
          </strong>
          <span className={base.lista}>{bloqueio ?? 'Os itens incompletos não impedem o envio, mas pesam no parecer.'}</span>
        </div>
        {editavel && (
          <div className={base.botoes}>
            {formState.isDirty && <span className={base.naoSalvo}>Alterações não salvas</span>}
            <button type="submit" className="botao" disabled={ocupado !== null}>
              {ocupado === 'salvando' ? 'Salvando…' : 'Salvar rascunho'}
            </button>
            <button
              type="button"
              className="botao botao-primario"
              disabled={Boolean(bloqueio) || ocupado !== null}
              title={bloqueio ?? undefined}
              onClick={() => setConfirmar(true)}
            >
              Enviar para o Portão 2
            </button>
          </div>
        )}
      </div>

      {mensagem && <Aviso tipo={mensagem.tipo}>{mensagem.texto}</Aviso>}

      {confirmar && (
        <div className={`cartao ${base.confirmacao}`} role="alertdialog" aria-labelledby="titulo-confirmar-proposta">
          <h2 id="titulo-confirmar-proposta" className="titulo-secao">
            Enviar a proposta para o Portão 2?
          </h2>
          <p>
            A proposta será congelada como versão {(versaoAtual?.numero ?? 0) + 1}. O custo total de{' '}
            {formatarMoeda(valores.financeira.custoTotal)} atualiza o valor do projeto (porte{' '}
            <strong>{portePrevisto ? NOME_PORTE[portePrevisto] : '—'}</strong>) e o projeto passa para Em análise · Portão 2.
            {feitos < completude.length && ` Ainda há ${completude.length - feitos} itens incompletos.`}
          </p>
          <div className={base.botoes}>
            <button type="button" className="botao" onClick={() => setConfirmar(false)} disabled={ocupado !== null}>
              Voltar
            </button>
            <button type="button" className="botao botao-primario" onClick={() => void enviar()} disabled={ocupado !== null}>
              {ocupado === 'enviando' ? 'Enviando…' : 'Confirmar envio'}
            </button>
          </div>
        </div>
      )}

      {/* Cálculos automáticos */}
      <section className={`cartao ${estilos.calculos}`} aria-labelledby="calculos">
        <h2 id="calculos" className="rotulo">
          Cálculos automáticos
        </h2>
        <dl className={estilos.indicadores}>
          <div>
            <dt>Cronograma × custo total</dt>
            <dd className="numero">
              {formatarMoeda(cronograma.soma)} de {formatarMoeda(valores.financeira.custoTotal)}
            </dd>
            {cronograma.aviso && (
              <dd className={estilos.alerta}>
                <span aria-hidden="true">⚠ </span>Diferença de {formatarPercentual(cronograma.diferenca)}: acima de{' '}
                {formatarPercentual(LIMITE_DIFERENCA_CRONOGRAMA, 0)}
              </dd>
            )}
          </div>
          <div>
            <dt>Cobertura por fontes garantidas</dt>
            <dd className="numero">{formatarPercentual(cobertura)}</dd>
          </div>
          <div>
            <dt>Custeio anual ÷ investimento</dt>
            <dd className="numero">{formatarPercentual(custeioRazao)}</dd>
            <dd className={estilos.sub}>média de {formatarMoeda(custeioMedio)} por ano</dd>
          </div>
          <div>
            <dt>Maturidade</dt>
            <dd className="numero">{formatarPercentual(mat, 0)}</dd>
            <dd className={estilos.sub}>itens concluídos e com anexo</dd>
          </div>
        </dl>
      </section>

      <fieldset disabled={!editavel} className={base.conteudo}>
        {/* ================= Estratégica ================= */}
        <Dimensao titulo={NOME_DIMENSAO.estrategica} pergunta="O projeto é necessário?" itens={completude.filter((i) => i.dimensao === 'estrategica')}>
          <Campo id="e-diag" rotulo="Diagnóstico com linha de base" dica="Os documentos de apoio vão em Anexos (aba Histórico e anexos ou no fim desta página).">
            <textarea id="e-diag" className="entrada" rows={5} {...register('estrategica.diagnostico')} />
          </Campo>
          <div className={base.cheia}>
            <span className="rotulo">Árvore de problemas</span>
            <p className={estilos.ajuda}>Um item por linha.</p>
            <div className={estilos.arvore}>
              {(
                [
                  ['causas', 'Causas'],
                  ['efeitos', 'Efeitos'],
                  ['meios', 'Meios'],
                  ['acoes', 'Ações'],
                ] as const
              ).map(([chave, rotulo]) => (
                <Controller
                  key={chave}
                  control={control}
                  name={`estrategica.arvore.${chave}`}
                  render={({ field }) => (
                    <AreaLista id={`arvore-${chave}`} rotulo={rotulo} valor={field.value} aoMudar={field.onChange} />
                  )}
                />
              ))}
            </div>
          </div>
          {(
            [
              ['referencia', 'População de referência'],
              ['afetada', 'População afetada'],
              ['objetivo', 'População objetivo'],
            ] as const
          ).map(([chave, rotulo]) => (
            <div key={chave} className={estilos.populacao}>
              <Campo id={`pop-${chave}`} rotulo={rotulo} largura="cheia">
                <input id={`pop-${chave}`} className="entrada" {...register(`estrategica.populacoes.${chave}.descricao`)} />
              </Campo>
              <Campo id={`pop-${chave}-q`} rotulo="Quantidade" largura="cheia">
                <Controller
                  control={control}
                  name={`estrategica.populacoes.${chave}.quantidade`}
                  render={({ field }) => <CampoNumero id={`pop-${chave}-q`} valor={field.value} aoMudar={field.onChange} casas={0} />}
                />
              </Campo>
            </div>
          ))}
          <Campo id="e-ppa" rotulo="Vínculo com PPA e metas de governo">
            <textarea id="e-ppa" className="entrada" rows={2} {...register('estrategica.vinculoPpa')} />
          </Campo>
          <Campo id="e-escopo" rotulo="Escopo">
            <textarea id="e-escopo" className="entrada" rows={3} {...register('estrategica.escopo')} />
          </Campo>
          <Indicadores control={control} />
        </Dimensao>

        {/* ================= Econômica ================= */}
        <Dimensao titulo={NOME_DIMENSAO.economica} pergunta="É a melhor forma de resolver o problema?" itens={completude.filter((i) => i.dimensao === 'economica')}>
          <Alternativas control={control} />
          <Aviso tipo="info">Custos e benefícios no motor da AvaliaRS: disponível na Etapa 3.</Aviso>
          <Campo id="ec-amb" rotulo="Riscos e impactos ambientais">
            <textarea id="ec-amb" className="entrada" rows={3} {...register('economica.riscosAmbientais')} />
          </Campo>
          <Campo id="ec-ird" rotulo="Índice de risco de desastre" largura="curta">
            <Controller
              control={control}
              name="economica.indiceRiscoDesastre"
              render={({ field }) => <CampoNumero id="ec-ird" valor={field.value} aoMudar={field.onChange} casas={2} />}
            />
          </Campo>
          <Campo id="ec-med" rotulo="Medidas de redução do risco" largura="media">
            <input id="ec-med" className="entrada" {...register('economica.medidasRisco')} />
          </Campo>
        </Dimensao>

        {/* ================= Financeira ================= */}
        <Dimensao titulo={NOME_DIMENSAO.financeira} pergunta="O Estado consegue pagar a obra e o custeio?" itens={completude.filter((i) => i.dimensao === 'financeira')}>
          <Campo id="f-custo" rotulo="Custo total de investimento (atualizado)" largura="media">
            <Controller
              control={control}
              name="financeira.custoTotal"
              render={({ field }) => <CampoNumero id="f-custo" valor={field.value} aoMudar={field.onChange} moeda />}
            />
          </Campo>
          <div className={base.porte}>
            <span className="rotulo">Porte com este valor</span>
            <span className={base.porteValor}>
              <EtiquetaPorte porte={portePrevisto} corteProximo={corteProximo(valores.financeira.custoTotal, cortes)} previsto />
              {portePrevisto && <span>{NOME_PORTE[portePrevisto]}</span>}
              {portePrevisto && projeto.porte && portePrevisto !== projeto.porte && (
                <span className={estilos.alerta}>muda o porte (hoje: {NOME_PORTE[projeto.porte]})</span>
              )}
            </span>
          </div>
          <Cronograma control={control} />
          <Fontes control={control} />
          <Custeio control={control} totais={custeioPorAno(valores)} />
          <Campo id="f-reserva" rotulo="Reserva para contingências (%)" largura="curta">
            <Controller
              control={control}
              name="financeira.reservaPercentual"
              render={({ field }) => <CampoNumero id="f-reserva" valor={field.value} aoMudar={field.onChange} casas={1} />}
            />
          </Campo>
          <Campo id="f-impacto" rotulo="Impacto no custeio do órgão" largura="media">
            <input id="f-impacto" className="entrada" {...register('financeira.impactoCusteioOrgao')} />
          </Campo>
        </Dimensao>

        {/* ================= Gerencial ================= */}
        <Dimensao titulo={NOME_DIMENSAO.gerencial} pergunta="O órgão consegue executar?" itens={completude.filter((i) => i.dimensao === 'gerencial')}>
          <Campo id="g-equipe" rotulo="Equipe" largura="media">
            <input id="g-equipe" className="entrada" {...register('gerencial.equipe')} />
          </Campo>
          <Campo id="g-resp" rotulo="Responsável técnico" largura="media">
            <input id="g-resp" className="entrada" {...register('gerencial.responsavelTecnico')} />
          </Campo>
          <Campo id="g-estagio" rotulo="Estágio do projeto" largura="media">
            <Controller
              control={control}
              name="gerencial.estagio"
              render={({ field }) => (
                <select id="g-estagio" className="entrada" value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value || null)}>
                  <option value="">Escolha…</option>
                  {ESTAGIOS_PROJETO.map((e) => (
                    <option key={e} value={e}>
                      {NOME_ESTAGIO[e]}
                    </option>
                  ))}
                </select>
              )}
            />
          </Campo>
          <Campo id="g-mod" rotulo="Modalidade de contratação" largura="media">
            <input id="g-mod" className="entrada" {...register('gerencial.modalidade')} />
          </Campo>
          <Campo id="g-lic" rotulo="Situação das licenças" largura="media">
            <input id="g-lic" className="entrada" {...register('gerencial.licencas')} />
          </Campo>
          <Campo id="g-ter" rotulo="Situação do terreno" largura="media">
            <input id="g-ter" className="entrada" {...register('gerencial.terreno')} />
          </Campo>
          <Controller
            control={control}
            name="gerencial.fornecedores"
            render={({ field }) => (
              <fieldset className={base.radios}>
                <legend className="rotulo">Existem fornecedores?</legend>
                {[
                  [true, 'Sim'],
                  [false, 'Não'],
                ].map(([v, r]) => (
                  <label key={String(v)} className={base.radio}>
                    <input type="radio" checked={field.value === v} onChange={() => field.onChange(v)} />
                    {r}
                  </label>
                ))}
              </fieldset>
            )}
          />
          <Campo id="g-forn" rotulo="Observação sobre fornecedores">
            <input id="g-forn" className="entrada" {...register('gerencial.fornecedoresObs')} />
          </Campo>
          <Riscos control={control} />
          <Campo id="g-mon" rotulo="Plano de monitoramento" largura="media">
            <textarea id="g-mon" className="entrada" rows={2} {...register('gerencial.monitoramento')} />
          </Campo>
          <Campo id="g-ind" rotulo="Indicador de entrega" largura="media">
            <textarea id="g-ind" className="entrada" rows={2} {...register('gerencial.indicadorEntrega')} />
          </Campo>
          <ChecklistEstudos control={control} itensComAnexo={itensComAnexo} />
        </Dimensao>
      </fieldset>

      <section className={base.secao} aria-labelledby="anexos-proposta">
        <h2 id="anexos-proposta" className="titulo-secao">
          Anexos
        </h2>
        <p className={estilos.ajuda}>
          Ligue o documento ao item do checklist para contar na maturidade (ex.: a licença ambiental emitida).
        </p>
        <PainelAnexos projetoId={projeto.id} anexos={anexos} permitirEnvio={editavel} aoEnviar={recarregar} />
      </section>
    </form>
  );
}

function Dimensao({
  titulo,
  pergunta,
  itens,
  children,
}: {
  titulo: string;
  pergunta: string;
  itens: { rotulo: string; ok: boolean }[];
  children: ReactNode;
}) {
  const id = `dim-${titulo}`;
  const faltam = itens.filter((i) => !i.ok);
  return (
    <section className={base.secao} aria-labelledby={id}>
      <header className={base.cabecaSecao}>
        <h2 id={id} className="titulo-secao">
          {titulo} <span className={estilos.pergunta}>· {pergunta}</span>
        </h2>
        {faltam.length === 0 ? (
          <span className={base.ok}>
            <span aria-hidden="true">✓</span> Completo
          </span>
        ) : (
          <ul className={base.pendencias}>
            {faltam.map((i) => (
              <li key={i.rotulo}>Falta: {i.rotulo}</li>
            ))}
          </ul>
        )}
      </header>
      <div className={base.grade}>{children}</div>
    </section>
  );
}

/** Lista de textos editada numa caixa, um item por linha. */
function AreaLista({ id, rotulo, valor, aoMudar }: { id: string; rotulo: string; valor: string[]; aoMudar: (v: string[]) => void }) {
  const [texto, setTexto] = useState(valor.join('\n'));
  return (
    <div className={estilos.campoLista}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <textarea
        id={id}
        className="entrada"
        rows={4}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          aoMudar(e.target.value.split('\n').map((l) => l.trim()).filter(Boolean));
        }}
      />
    </div>
  );
}

function Indicadores({ control }: { control: Control<PropostaDados> }) {
  const lista = useFieldArray({ control, name: 'estrategica.indicadores', keyName: '_chave' });
  return (
    <div className={base.cheia}>
      <span className="rotulo">Indicadores de resultado com meta</span>
      <table className={`tabela ${estilos.tabelaEdicao}`}>
        <thead>
          <tr>
            <th scope="col">Indicador</th>
            <th scope="col">Linha de base</th>
            <th scope="col">Meta</th>
            <th scope="col">Ano</th>
            <th scope="col">
              <span className="so-leitor">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lista.fields.map((f, i) => (
            <tr key={f._chave}>
              <td>
                <input className="entrada" aria-label={`Indicador ${i + 1}`} {...control.register(`estrategica.indicadores.${i}.nome`)} />
              </td>
              <td>
                <input className="entrada" aria-label={`Linha de base ${i + 1}`} {...control.register(`estrategica.indicadores.${i}.linhaBase`)} />
              </td>
              <td>
                <input className="entrada" aria-label={`Meta ${i + 1}`} {...control.register(`estrategica.indicadores.${i}.meta`)} />
              </td>
              <td className={estilos.colAno}>
                <input className="entrada numero" maxLength={4} aria-label={`Ano ${i + 1}`} {...control.register(`estrategica.indicadores.${i}.ano`)} />
              </td>
              <td>
                <button type="button" className="botao-link" onClick={() => lista.remove(i)}>
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        className="botao botao-pequeno"
        onClick={() => lista.append({ id: crypto.randomUUID(), nome: '', linhaBase: '', meta: '', ano: '' })}
      >
        Adicionar indicador
      </button>
    </div>
  );
}

function Alternativas({ control }: { control: Control<PropostaDados> }) {
  const lista = useFieldArray({ control, name: 'economica.alternativas', keyName: '_chave' });
  return (
    <div className={base.cheia}>
      <span className="rotulo">Alternativas detalhadas (3 ou mais, incluindo não fazer)</span>
      <table className={`tabela ${estilos.tabelaEdicao}`}>
        <thead>
          <tr>
            <th scope="col">Tipo</th>
            <th scope="col">Nome</th>
            <th scope="col">Tamanho</th>
            <th scope="col">Tecnologia</th>
            <th scope="col">Localização</th>
            <th scope="col" className="direita">
              Custo
            </th>
            <th scope="col">
              <span className="so-leitor">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lista.fields.map((f, i) => (
            <tr key={f._chave}>
              <td className={estilos.colTipo}>
                <select className="entrada" aria-label={`Tipo da alternativa ${i + 1}`} {...control.register(`economica.alternativas.${i}.tipo`)}>
                  {TIPOS_ALTERNATIVA.map((t) => (
                    <option key={t} value={t}>
                      {NOME_TIPO_ALTERNATIVA[t]}
                    </option>
                  ))}
                </select>
              </td>
              {(['nome', 'tamanho', 'tecnologia', 'localizacao'] as const).map((c) => (
                <td key={c}>
                  <input className="entrada" aria-label={`${c} da alternativa ${i + 1}`} {...control.register(`economica.alternativas.${i}.${c}`)} />
                </td>
              ))}
              <td className={estilos.colValor}>
                <Controller
                  control={control}
                  name={`economica.alternativas.${i}.custo`}
                  render={({ field }) => <CampoNumero id={`alt-p-${i}`} valor={field.value} aoMudar={field.onChange} />}
                />
              </td>
              <td>
                <button type="button" className="botao-link" onClick={() => lista.remove(i)}>
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        className="botao botao-pequeno"
        onClick={() =>
          lista.append({ id: crypto.randomUUID(), nome: '', tipo: 'normal', custo: null, tamanho: '', tecnologia: '', localizacao: '' })
        }
      >
        Adicionar alternativa
      </button>
    </div>
  );
}

function Cronograma({ control }: { control: Control<PropostaDados> }) {
  const lista = useFieldArray({ control, name: 'financeira.cronograma', keyName: '_chave' });
  return (
    <div className={estilos.metade}>
      <span className="rotulo">Cronograma físico-financeiro por ano</span>
      <table className={`tabela ${estilos.tabelaEdicao}`}>
        <thead>
          <tr>
            <th scope="col">Ano</th>
            <th scope="col" className="direita">
              Valor (R$)
            </th>
            <th scope="col">
              <span className="so-leitor">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lista.fields.map((f, i) => (
            <tr key={f._chave}>
              <td className={estilos.colAno}>
                <input className="entrada numero" maxLength={4} aria-label={`Ano ${i + 1} do cronograma`} {...control.register(`financeira.cronograma.${i}.ano`)} />
              </td>
              <td>
                <Controller
                  control={control}
                  name={`financeira.cronograma.${i}.valor`}
                  render={({ field }) => <CampoNumero id={`cron-${i}`} valor={field.value} aoMudar={field.onChange} />}
                />
              </td>
              <td>
                <button type="button" className="botao-link" onClick={() => lista.remove(i)}>
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="botao botao-pequeno" onClick={() => lista.append({ id: crypto.randomUUID(), ano: '', valor: null })}>
        Adicionar ano
      </button>
    </div>
  );
}

function Fontes({ control }: { control: Control<PropostaDados> }) {
  const lista = useFieldArray({ control, name: 'financeira.fontes', keyName: '_chave' });
  const { fontes } = useParametros();
  return (
    <div className={estilos.metade}>
      <span className="rotulo">Fontes por ano com situação</span>
      <table className={`tabela ${estilos.tabelaEdicao}`}>
        <thead>
          <tr>
            <th scope="col">Ano</th>
            <th scope="col">Fonte</th>
            <th scope="col" className="direita">
              Valor (R$)
            </th>
            <th scope="col">Situação</th>
            <th scope="col">
              <span className="so-leitor">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lista.fields.map((f, i) => (
            <tr key={f._chave}>
              <td className={estilos.colAno}>
                <input className="entrada numero" maxLength={4} aria-label={`Ano da fonte ${i + 1}`} {...control.register(`financeira.fontes.${i}.ano`)} />
              </td>
              <td>
                <input className="entrada" list="lista-fontes" aria-label={`Fonte ${i + 1}`} {...control.register(`financeira.fontes.${i}.fonte`)} />
              </td>
              <td>
                <Controller
                  control={control}
                  name={`financeira.fontes.${i}.valor`}
                  render={({ field }) => <CampoNumero id={`fonte-v-${i}`} valor={field.value} aoMudar={field.onChange} />}
                />
              </td>
              <td>
                <select className="entrada" aria-label={`Situação da fonte ${i + 1}`} {...control.register(`financeira.fontes.${i}.situacao`)}>
                  {SITUACOES_FONTE.map((s) => (
                    <option key={s} value={s}>
                      {NOME_SITUACAO_FONTE[s]}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <button type="button" className="botao-link" onClick={() => lista.remove(i)}>
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <datalist id="lista-fontes">
        {fontes.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      <button
        type="button"
        className="botao botao-pequeno"
        onClick={() => lista.append({ id: crypto.randomUUID(), ano: '', fonte: '', valor: null, situacao: 'prevista' })}
      >
        Adicionar fonte
      </button>
    </div>
  );
}

function Custeio({ control, totais }: { control: Control<PropostaDados>; totais: number[] }) {
  const lista = useFieldArray({ control, name: 'financeira.custeio.linhas', keyName: '_chave' });
  const anos = Array.from({ length: ANOS_CUSTEIO }, (_, i) => i + 1);
  return (
    <div className={base.cheia}>
      <span className="rotulo">Custeio anual após a entrega, por natureza (R$, anos 1 a 10)</span>
      <div className={estilos.rolagemHorizontal}>
        <table className={`tabela ${estilos.tabelaCusteio}`}>
          <thead>
            <tr>
              <th scope="col">Natureza</th>
              {anos.map((a) => (
                <th key={a} scope="col" className="direita">
                  Ano {a}
                </th>
              ))}
              <th scope="col">
                <span className="so-leitor">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lista.fields.map((f, i) => (
              <tr key={f._chave}>
                <td className={estilos.colNatureza}>
                  <input className="entrada" aria-label={`Natureza ${i + 1}`} placeholder="Pessoal, manutenção…" {...control.register(`financeira.custeio.linhas.${i}.natureza`)} />
                </td>
                {anos.map((a) => (
                  <td key={a}>
                    <Controller
                      control={control}
                      name={`financeira.custeio.linhas.${i}.valores.${a - 1}`}
                      render={({ field }) => (
                        <CampoNumero id={`cust-${i}-${a}`} valor={field.value ?? null} aoMudar={field.onChange} casas={0} />
                      )}
                    />
                  </td>
                ))}
                <td>
                  <button type="button" className="botao-link" onClick={() => lista.remove(i)}>
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {totais.map((t, i) => (
                <td key={i} className="direita">
                  {t ? t.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : '—'}
                </td>
              ))}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <button
        type="button"
        className="botao botao-pequeno"
        onClick={() => lista.append({ id: crypto.randomUUID(), natureza: '', valores: Array.from({ length: ANOS_CUSTEIO }, () => null) })}
      >
        Adicionar natureza
      </button>
    </div>
  );
}

function Riscos({ control }: { control: Control<PropostaDados> }) {
  const lista = useFieldArray({ control, name: 'gerencial.riscos', keyName: '_chave' });
  return (
    <div className={base.cheia}>
      <span className="rotulo">Riscos de execução com mitigação</span>
      <table className={`tabela ${estilos.tabelaEdicao}`}>
        <thead>
          <tr>
            <th scope="col">Risco</th>
            <th scope="col">Mitigação</th>
            <th scope="col">
              <span className="so-leitor">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lista.fields.map((f, i) => (
            <tr key={f._chave}>
              <td>
                <input className="entrada" aria-label={`Risco ${i + 1}`} {...control.register(`gerencial.riscos.${i}.descricao`)} />
              </td>
              <td>
                <input className="entrada" aria-label={`Mitigação ${i + 1}`} {...control.register(`gerencial.riscos.${i}.mitigacao`)} />
              </td>
              <td>
                <button type="button" className="botao-link" onClick={() => lista.remove(i)}>
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="botao botao-pequeno" onClick={() => lista.append({ id: crypto.randomUUID(), descricao: '', mitigacao: '' })}>
        Adicionar risco
      </button>
    </div>
  );
}

function ChecklistEstudos({ control, itensComAnexo }: { control: Control<PropostaDados>; itensComAnexo: Set<ItemEstudo> }) {
  return (
    <div className={base.cheia}>
      <span className="rotulo">Situação dos estudos e licenças (campo 12 atualizado)</span>
      <table className="tabela">
        <thead>
          <tr>
            <th scope="col">Item</th>
            {SITUACOES_ESTUDO.map((s) => (
              <th key={s} scope="col">
                {NOME_SITUACAO_ESTUDO[s]}
              </th>
            ))}
            <th scope="col">Anexo</th>
          </tr>
        </thead>
        <tbody>
          {ITENS_ESTUDOS.map((item) => (
            <Controller
              key={item}
              control={control}
              name={`gerencial.estudos.${item}`}
              render={({ field }) => (
                <tr>
                  <th scope="row" className={base.itemEstudo}>
                    {NOME_ITEM_ESTUDO[item]}
                  </th>
                  {SITUACOES_ESTUDO.map((s) => (
                    <td key={s}>
                      <input
                        type="radio"
                        name={`prop-estudo-${item}`}
                        className={base.radioTabela}
                        aria-label={`${NOME_ITEM_ESTUDO[item]}: ${NOME_SITUACAO_ESTUDO[s]}`}
                        checked={field.value === s}
                        onChange={() => field.onChange(s)}
                      />
                    </td>
                  ))}
                  <td className={estilos.sub}>{itensComAnexo.has(item) ? 'Sim' : '—'}</td>
                </tr>
              )}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
