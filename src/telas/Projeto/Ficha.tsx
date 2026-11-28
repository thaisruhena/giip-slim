import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useWatch, type Control } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useParametros } from '../../app/ParametrosProvider';
import { Aviso } from '../../componentes/Aviso';
import { Campo, CampoNumero } from '../../componentes/Campo';
import { GrupoMarcar } from '../../componentes/GrupoMarcar';
import { EtiquetaPorte } from '../../componentes/Selos';
import { mensagemDeErro } from '../../dados/cliente';
import { enviarFichaPerfil, salvarRascunhoFicha, type Projeto } from '../../dados/projetos';
import {
  ITENS_ESTUDOS,
  lerListaTexto,
  NOME_ITEM_ESTUDO,
  NOME_SITUACAO_ESTUDO,
  NOME_TIPO_ALTERNATIVA,
  NOMES_CAMPOS,
  normalizarFicha,
  SITUACOES_ESTUDO,
  TIPOS_ALTERNATIVA,
  type FichaPerfil,
  type IdentificacaoProjeto,
} from '../../dominio/fichaPerfil';
import { formatarMoeda } from '../../dominio/formatos';
import { calcularPorte, corteProximo, NOME_PORTE } from '../../dominio/porte';
import {
  alertaProblema,
  camposFaltando,
  MINIMO_CARACTERES_PROBLEMA,
  pendenciasFicha,
  pendenciasIdentificacao,
  resumoPendencias,
  type Pendencia,
} from '../../dominio/validacoesFicha';
import { useProjeto } from './Projeto';
import estilos from './Ficha.module.css';

interface FormFicha {
  ident: Omit<IdentificacaoProjeto, 'municipios'> & { municipiosTexto: string };
  campos: FichaPerfil;
}

function valoresIniciais(p: Projeto): FormFicha {
  return {
    ident: {
      nome: p.nome,
      orgao: p.orgao,
      eixo: p.eixo ?? '',
      regioesFuncionais: p.regioes_funcionais,
      municipiosTexto: p.municipios.join(', '),
      origemRecurso: p.origem_recurso,
      codigoOrigem: p.codigo_origem ?? '',
    },
    campos: normalizarFicha(p.rascunho_perfil),
  };
}

function paraIdentificacao(ident: FormFicha['ident']): IdentificacaoProjeto {
  const { municipiosTexto, ...resto } = ident;
  return { ...resto, municipios: lerListaTexto(municipiosTexto) };
}

/** Só alternativas com nome vão para a versão congelada. */
function camposParaEnvio(campos: FichaPerfil): FichaPerfil {
  return { ...campos, alternativas: campos.alternativas.filter((a) => a.nome.trim()) };
}

export function Ficha() {
  const { projeto, versoes, recarregar } = useProjeto();
  const parametros = useParametros();
  const navegar = useNavigate();
  const editavel = projeto.status === 'rascunho';

  const iniciais = useMemo(() => valoresIniciais(projeto), [projeto]);
  const { control, register, handleSubmit, reset, getValues, formState } = useForm<FormFicha>({ defaultValues: iniciais });
  const alternativas = useFieldArray({ control, name: 'campos.alternativas', keyName: '_chave' });
  const valores = useWatch({ control }) as FormFicha;

  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState<'salvando' | 'enviando' | null>(null);
  const [confirmarEnvio, setConfirmarEnvio] = useState(false);

  // Avisar antes de sair com alterações não salvas
  useEffect(() => {
    if (!formState.isDirty) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [formState.isDirty]);

  const campos = normalizarFicha(valores.campos);
  const ident = paraIdentificacao(valores.ident ?? iniciais.ident);
  const pendencias: Pendencia[] = [...pendenciasIdentificacao(ident), ...pendenciasFicha(campos)];
  const faltam = camposFaltando(pendencias);
  const completa = pendencias.length === 0;
  const pendenciasDo = (campo: number) => pendencias.filter((p) => p.campo === campo);

  const portePrevisto = calcularPorte(campos.custo.valor, parametros.cortes);
  const fronteira = corteProximo(campos.custo.valor, parametros.cortes);
  const alerta = alertaProblema(campos.problema.texto);
  const versaoAtual = versoes.find((v) => v.fase === 'perfil');

  async function salvar(dados: FormFicha) {
    setOcupado('salvando');
    setMensagem(null);
    try {
      await salvarRascunhoFicha(projeto.id, paraIdentificacao(dados.ident), dados.campos);
      reset(dados);
      setMensagem({ tipo: 'sucesso', texto: 'Rascunho salvo.' });
      recarregar();
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  async function enviar() {
    const dados = getValues();
    const identificacao = paraIdentificacao(dados.ident);
    const camposEnvio = camposParaEnvio(normalizarFicha(dados.campos));
    setOcupado('enviando');
    setMensagem(null);
    try {
      await salvarRascunhoFicha(projeto.id, identificacao, dados.campos);
      reset(dados);
      const numero = await enviarFichaPerfil(projeto.id, { identificacao, campos: camposEnvio });
      setConfirmarEnvio(false);
      recarregar();
      navegar(`/projetos/${projeto.id}`, { state: { aviso: `Ficha enviada ao Portão 1 (versão ${numero}).` } });
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: mensagemDeErro(e) });
      setConfirmarEnvio(false);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <form className={estilos.ficha} onSubmit={handleSubmit(salvar)} noValidate>
      {!editavel && (
        <Aviso tipo="info">
          {versaoAtual
            ? `A versão ${versaoAtual.numero} desta ficha foi enviada ao Portão 1 e está congelada. `
            : ''}
          A ficha só pode ser editada com o projeto em Rascunho. Para reformular, o projeto precisa voltar ao rascunho
          (a nova edição vira uma nova versão).
        </Aviso>
      )}

      <div className={estilos.barra} aria-live="polite">
        <div className={estilos.resumo}>
          <strong>{resumoPendencias(pendencias)}</strong>
          {faltam.length > 0 && <span className={estilos.lista}>Campos: {faltam.join(', ')}</span>}
        </div>
        {editavel && (
          <div className={estilos.botoes}>
            {formState.isDirty && <span className={estilos.naoSalvo}>Alterações não salvas</span>}
            <button type="submit" className="botao" disabled={ocupado !== null}>
              {ocupado === 'salvando' ? 'Salvando…' : 'Salvar rascunho'}
            </button>
            <button
              type="button"
              className="botao botao-primario"
              disabled={!completa || ocupado !== null}
              title={completa ? undefined : 'Preencha os campos pendentes para enviar'}
              onClick={() => setConfirmarEnvio(true)}
            >
              Enviar para o Portão 1
            </button>
          </div>
        )}
      </div>

      {mensagem && <Aviso tipo={mensagem.tipo}>{mensagem.texto}</Aviso>}

      {confirmarEnvio && (
        <div className={`cartao ${estilos.confirmacao}`} role="alertdialog" aria-labelledby="titulo-confirmar">
          <h2 id="titulo-confirmar" className="titulo-secao">
            Enviar a ficha para o Portão 1?
          </h2>
          <p>
            A ficha será congelada como versão {(versaoAtual?.numero ?? 0) + 1}. O valor de{' '}
            {formatarMoeda(campos.custo.valor)} define o porte{' '}
            <strong>{portePrevisto ? NOME_PORTE[portePrevisto] : '—'}</strong> e o projeto passa para Em análise ·
            Portão 1.
          </p>
          <div className={estilos.botoes}>
            <button type="button" className="botao" onClick={() => setConfirmarEnvio(false)} disabled={ocupado !== null}>
              Voltar
            </button>
            <button type="button" className="botao botao-primario" onClick={() => void enviar()} disabled={ocupado !== null}>
              {ocupado === 'enviando' ? 'Enviando…' : 'Confirmar envio'}
            </button>
          </div>
        </div>
      )}

      <fieldset disabled={!editavel} className={estilos.conteudo}>
        {/* ---------- Identificação ---------- */}
        <Secao numero={null} titulo="Identificação do projeto" pendencias={pendenciasDo(0)}>
          <Campo id="ident-nome" rotulo="Nome do projeto">
            <input id="ident-nome" className="entrada" {...register('ident.nome')} />
          </Campo>
          <Campo id="ident-orgao" rotulo="Órgão proponente" largura="media">
            <select id="ident-orgao" className="entrada" {...register('ident.orgao')}>
              <option value="">Escolha…</option>
              {[...new Set([...parametros.orgaos, iniciais.ident.orgao])].filter(Boolean).map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Campo>
          <Campo
            id="ident-eixo"
            rotulo="Eixo ou setor"
            largura="media"
            dica={parametros.eixos.length === 0 ? 'Lista de eixos ainda não definida: digite o eixo.' : undefined}
          >
            {parametros.eixos.length === 0 ? (
              <input id="ident-eixo" className="entrada" {...register('ident.eixo')} />
            ) : (
              <select id="ident-eixo" className="entrada" {...register('ident.eixo')}>
                <option value="">Escolha…</option>
                {[...new Set([...parametros.eixos, iniciais.ident.eixo])].filter(Boolean).map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Controller
            control={control}
            name="ident.regioesFuncionais"
            render={({ field }) => (
              <GrupoMarcar legenda="Regiões funcionais" opcoes={parametros.regioes} valor={field.value} aoMudar={field.onChange} />
            )}
          />
          <Campo id="ident-municipios" rotulo="Municípios" dica="Separe por vírgulas. Ex.: Porto Alegre, Canoas">
            <input id="ident-municipios" className="entrada" {...register('ident.municipiosTexto')} />
          </Campo>
          <Controller
            control={control}
            name="ident.origemRecurso"
            render={({ field }) => (
              <GrupoMarcar
                legenda="Origem dos recursos pretendida"
                opcoes={parametros.fontes}
                valor={field.value}
                aoMudar={field.onChange}
              />
            )}
          />
          <Campo id="ident-codigo" rotulo="Código de origem" largura="media" dica="Ex.: número da ação no Funrigs">
            <input id="ident-codigo" className="entrada" {...register('ident.codigoOrigem')} />
          </Campo>
        </Secao>

        {/* ---------- 1. Problema ---------- */}
        <Secao numero={1} pendencias={pendenciasDo(1)}>
          <Campo
            id="c1-texto"
            rotulo="Problema"
            dica={`Descreva a situação que afeta a população, com números. Mínimo de ${MINIMO_CARACTERES_PROBLEMA} caracteres (agora: ${campos.problema.texto.trim().length}).`}
          >
            <textarea id="c1-texto" className="entrada" rows={4} {...register('campos.problema.texto')} />
          </Campo>
          {alerta && (
            <div className={estilos.cheia}>
              <Aviso tipo="atencao">{alerta}</Aviso>
            </div>
          )}
          <Campo id="c1-indicador" rotulo="Indicador da linha de base" largura="media">
            <input id="c1-indicador" className="entrada" {...register('campos.problema.indicador')} />
          </Campo>
          <Campo id="c1-valor" rotulo="Valor da linha de base" largura="curta">
            <input id="c1-valor" className="entrada" {...register('campos.problema.valorBase')} />
          </Campo>
          <Campo id="c1-ano" rotulo="Ano da linha de base" largura="curta">
            <input id="c1-ano" className="entrada numero" inputMode="numeric" maxLength={4} {...register('campos.problema.anoBase')} />
          </Campo>
        </Secao>

        {/* ---------- 2. Público ---------- */}
        <Secao numero={2} pendencias={pendenciasDo(2)}>
          <Campo id="c2-descricao" rotulo="Descrição do público">
            <input id="c2-descricao" className="entrada" {...register('campos.publico.descricao')} />
          </Campo>
          <Campo id="c2-quantidade" rotulo="Quantidade" largura="media">
            <Controller
              control={control}
              name="campos.publico.quantidade"
              render={({ field }) => <CampoNumero id="c2-quantidade" valor={field.value} aoMudar={field.onChange} casas={0} />}
            />
          </Campo>
          <Campo id="c2-unidade" rotulo="Unidade" largura="media" dica="Ex.: pessoas, alunos, famílias, veículos/dia">
            <input id="c2-unidade" className="entrada" {...register('campos.publico.unidade')} />
          </Campo>
        </Secao>

        {/* ---------- 3. PPA ---------- */}
        <Secao numero={3} pendencias={pendenciasDo(3)}>
          <Campo id="c3-pc" rotulo="Código do programa" largura="curta">
            <input id="c3-pc" className="entrada" {...register('campos.ppa.programaCodigo')} />
          </Campo>
          <Campo id="c3-pn" rotulo="Nome do programa" largura="curta">
            <input id="c3-pn" className="entrada" {...register('campos.ppa.programaNome')} />
          </Campo>
          <Campo id="c3-ac" rotulo="Código da ação" largura="curta">
            <input id="c3-ac" className="entrada" {...register('campos.ppa.acaoCodigo')} />
          </Campo>
          <Campo id="c3-an" rotulo="Nome da ação" largura="curta">
            <input id="c3-an" className="entrada" {...register('campos.ppa.acaoNome')} />
          </Campo>
        </Secao>

        {/* ---------- 4. Objetivo ---------- */}
        <Secao numero={4} pendencias={pendenciasDo(4)}>
          <Campo id="c4-texto" rotulo="Objetivo">
            <textarea id="c4-texto" className="entrada" rows={3} {...register('campos.objetivo.texto')} />
          </Campo>
          <Campo id="c4-indicador" rotulo="Indicador de resultado" largura="media">
            <input id="c4-indicador" className="entrada" {...register('campos.objetivo.indicador')} />
          </Campo>
          <Campo id="c4-meta" rotulo="Meta" largura="curta">
            <input id="c4-meta" className="entrada" {...register('campos.objetivo.meta')} />
          </Campo>
          <Campo id="c4-ano" rotulo="Ano da meta" largura="curta">
            <input id="c4-ano" className="entrada numero" inputMode="numeric" maxLength={4} {...register('campos.objetivo.anoMeta')} />
          </Campo>
        </Secao>

        {/* ---------- 5. PPP ---------- */}
        <Secao numero={5} pendencias={pendenciasDo(5)}>
          <Controller
            control={control}
            name="campos.ppp.potencial"
            render={({ field }) => (
              <fieldset className={estilos.radios}>
                <legend className="rotulo">Há potencial de PPP?</legend>
                {[
                  [true, 'Sim'],
                  [false, 'Não'],
                ].map(([v, rotulo]) => (
                  <label key={String(v)} className={estilos.radio}>
                    <input type="radio" checked={field.value === v} onChange={() => field.onChange(v)} />
                    {rotulo}
                  </label>
                ))}
              </fieldset>
            )}
          />
          {campos.ppp.potencial === true && (
            <div className={estilos.cheia}>
              <Aviso tipo="info">O projeto fica marcado para envio à Secretaria de Parcerias.</Aviso>
            </div>
          )}
          <Campo id="c5-just" rotulo="Justificativa curta">
            <input id="c5-just" className="entrada" {...register('campos.ppp.justificativa')} />
          </Campo>
        </Secao>

        {/* ---------- 6. Alternativas ---------- */}
        <Secao numero={6} pendencias={pendenciasDo(6)}>
          <p className={`${estilos.cheia} ${estilos.ajuda}`}>
            Mínimo de 3 alternativas, sendo uma delas "não fazer" ou "fazer menos".
          </p>
          <div className={estilos.cheia}>
            <table className={`tabela ${estilos.tabelaAlternativas}`}>
              <thead>
                <tr>
                  <th scope="col">Tipo</th>
                  <th scope="col">Nome</th>
                  <th scope="col">Descrição</th>
                  <th scope="col" className="direita">
                    Custo estimado
                  </th>
                  <th scope="col">
                    <span className="so-leitor">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {alternativas.fields.map((alt, i) => (
                  <tr key={alt._chave}>
                    <td>
                      <select
                        className="entrada"
                        aria-label={`Tipo da alternativa ${i + 1}`}
                        {...register(`campos.alternativas.${i}.tipo`)}
                      >
                        {TIPOS_ALTERNATIVA.map((t) => (
                          <option key={t} value={t}>
                            {NOME_TIPO_ALTERNATIVA[t]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="entrada"
                        aria-label={`Nome da alternativa ${i + 1}`}
                        {...register(`campos.alternativas.${i}.nome`)}
                      />
                    </td>
                    <td>
                      <input
                        className="entrada"
                        aria-label={`Descrição da alternativa ${i + 1}`}
                        {...register(`campos.alternativas.${i}.descricao`)}
                      />
                    </td>
                    <td>
                      <Controller
                        control={control}
                        name={`campos.alternativas.${i}.custo`}
                        render={({ field }) => (
                          <CampoNumero id={`alt-custo-${i}`} valor={field.value} aoMudar={field.onChange} moeda />
                        )}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="botao-link"
                        onClick={() => alternativas.remove(i)}
                        aria-label={`Remover alternativa ${i + 1}`}
                      >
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
                alternativas.append({ id: crypto.randomUUID(), nome: '', descricao: '', custo: null, tipo: 'normal' })
              }
            >
              Adicionar alternativa
            </button>
          </div>
        </Secao>

        {/* ---------- 7. Preferida ---------- */}
        <Secao numero={7} pendencias={pendenciasDo(7)}>
          <Campo id="c7-id" rotulo="Alternativa preferida" largura="media">
            <Controller
              control={control}
              name="campos.preferida.id"
              render={({ field }) => (
                <select
                  id="c7-id"
                  className="entrada"
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value || null)}
                >
                  <option value="">Escolha…</option>
                  {campos.alternativas
                    .filter((a) => a.nome.trim())
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nome}
                      </option>
                    ))}
                </select>
              )}
            />
          </Campo>
          <Campo id="c7-motivo" rotulo="Motivo da escolha">
            <textarea id="c7-motivo" className="entrada" rows={2} {...register('campos.preferida.motivo')} />
          </Campo>
        </Secao>

        {/* ---------- 8. Custo ---------- */}
        <Secao numero={8} pendencias={pendenciasDo(8)}>
          <Campo id="c8-valor" rotulo="Custo total de investimento" largura="media" dica="A preços de mercado do ano corrente.">
            <Controller
              control={control}
              name="campos.custo.valor"
              render={({ field }) => <CampoNumero id="c8-valor" valor={field.value} aoMudar={field.onChange} moeda />}
            />
          </Campo>
          <div className={estilos.porte}>
            <span className="rotulo">Porte previsto</span>
            <span className={estilos.porteValor}>
              <EtiquetaPorte porte={portePrevisto} corteProximo={fronteira} previsto />
              {portePrevisto && <span>{NOME_PORTE[portePrevisto]}</span>}
            </span>
          </div>
          <Campo id="c8-ano" rotulo="Ano dos preços" largura="curta">
            <input id="c8-ano" className="entrada numero" inputMode="numeric" maxLength={4} {...register('campos.custo.ano')} />
          </Campo>
          <Campo id="c8-base" rotulo="Base da estimativa" dica="Ex.: orçamento SINAPI, obra semelhante, cotação">
            <input id="c8-base" className="entrada" {...register('campos.custo.base')} />
          </Campo>
        </Secao>

        {/* ---------- 9. Fonte ---------- */}
        <Secao numero={9} pendencias={pendenciasDo(9)}>
          <Controller
            control={control}
            name="campos.fontes.lista"
            render={({ field }) => (
              <GrupoMarcar legenda="Fonte provável" opcoes={parametros.fontes} valor={field.value} aoMudar={field.onChange} />
            )}
          />
          <Campo id="c9-obs" rotulo="Observação">
            <input id="c9-obs" className="entrada" {...register('campos.fontes.observacao')} />
          </Campo>
        </Secao>

        {/* ---------- 10. Custeio ---------- */}
        <Secao numero={10} pendencias={pendenciasDo(10)}>
          <Campo id="c10-valor" rotulo="Custeio anual estimado (R$ por ano)" largura="media">
            <Controller
              control={control}
              name="campos.custeio.valorAnual"
              render={({ field }) => <CampoNumero id="c10-valor" valor={field.value} aoMudar={field.onChange} moeda />}
            />
          </Campo>
          <Campo id="c10-comp" rotulo="O que compõe" largura="media" dica="Ex.: pessoal, manutenção, energia">
            <input id="c10-comp" className="entrada" {...register('campos.custeio.composicao')} />
          </Campo>
          {campos.custeio.valorAnual === 0 && (
            <Campo id="c10-zero" rotulo="Justificativa do custeio zero">
              <input id="c10-zero" className="entrada" {...register('campos.custeio.justificativaZero')} />
            </Campo>
          )}
        </Secao>

        {/* ---------- 11. Responsável ---------- */}
        <Secao numero={11} pendencias={pendenciasDo(11)}>
          <Campo id="c11-nome" rotulo="Nome" largura="media">
            <input id="c11-nome" className="entrada" {...register('campos.responsavel.nome')} />
          </Campo>
          <Campo id="c11-cargo" rotulo="Cargo" largura="media">
            <input id="c11-cargo" className="entrada" {...register('campos.responsavel.cargo')} />
          </Campo>
          <Campo id="c11-contato" rotulo="Contato no órgão" dica="E-mail ou telefone">
            <input id="c11-contato" className="entrada" {...register('campos.responsavel.contato')} />
          </Campo>
        </Secao>

        {/* ---------- 12. Estudos ---------- */}
        <Secao numero={12} pendencias={pendenciasDo(12)}>
          <EstudosChecklist control={control} />
          {campos.estudos.itens.outros && campos.estudos.itens.outros !== 'nao_se_aplica' && (
            <Campo id="c12-outros" rotulo="Quais outros estudos ou licenças?">
              <input id="c12-outros" className="entrada" {...register('campos.estudos.outrosDescricao')} />
            </Campo>
          )}
        </Secao>
      </fieldset>
    </form>
  );
}

function Secao({
  numero,
  titulo,
  pendencias,
  children,
}: {
  numero: number | null;
  titulo?: string;
  pendencias: Pendencia[];
  children: ReactNode;
}) {
  const nome = titulo ?? (numero ? NOMES_CAMPOS[numero] : '');
  const id = `secao-${numero ?? 'id'}`;
  return (
    <section className={estilos.secao} aria-labelledby={id}>
      <header className={estilos.cabecaSecao}>
        <h2 id={id} className="titulo-secao">
          {numero !== null && <span className={estilos.numero}>{numero}</span>}
          {nome}
        </h2>
        {pendencias.length === 0 ? (
          <span className={estilos.ok}>
            <span aria-hidden="true">✓</span> Completo
          </span>
        ) : (
          <ul className={estilos.pendencias}>
            {pendencias.map((p) => (
              <li key={p.mensagem}>{p.mensagem}</li>
            ))}
          </ul>
        )}
      </header>
      <div className={estilos.grade}>{children}</div>
    </section>
  );
}

function EstudosChecklist({ control }: { control: Control<FormFicha> }) {
  return (
    <div className={estilos.cheia}>
      <table className="tabela">
        <thead>
          <tr>
            <th scope="col">Item</th>
            {SITUACOES_ESTUDO.map((s) => (
              <th key={s} scope="col">
                {NOME_SITUACAO_ESTUDO[s]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ITENS_ESTUDOS.map((item) => (
            <Controller
              key={item}
              control={control}
              name={`campos.estudos.itens.${item}`}
              render={({ field }) => (
                <tr>
                  <th scope="row" className={estilos.itemEstudo}>
                    {NOME_ITEM_ESTUDO[item]}
                  </th>
                  {SITUACOES_ESTUDO.map((s) => (
                    <td key={s}>
                      <input
                        type="radio"
                        name={`estudo-${item}`}
                        className={estilos.radioTabela}
                        aria-label={`${NOME_ITEM_ESTUDO[item]}: ${NOME_SITUACAO_ESTUDO[s]}`}
                        checked={field.value === s}
                        onChange={() => field.onChange(s)}
                      />
                    </td>
                  ))}
                </tr>
              )}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
