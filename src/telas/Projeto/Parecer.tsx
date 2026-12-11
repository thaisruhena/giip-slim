import { useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { useParametros } from '../../app/ParametrosProvider';
import { useCarregar } from '../../app/useCarregar';
import { Aviso } from '../../componentes/Aviso';
import { DialogoStatus } from '../../componentes/DialogoStatus';
import { ListaCondicoes } from '../../componentes/ListaCondicoes';
import { BotaoBaixar } from '../../componentes/PainelAnexos';
import { Regua } from '../../componentes/Regua';
import { SeloSemaforo } from '../../componentes/Selos';
import { mensagemDeErro } from '../../dados/cliente';
import {
  avancarPortao2,
  divergenciaPortao2,
  registrarParecerPortao1,
  registrarParecerPortao2,
  souAutorAnalistaPortao2,
  type DadosParecer,
  type Parecer as ParecerBanco,
  type Versao,
} from '../../dados/projetos';
import { pendenciasCondicao, type CondicaoNova } from '../../dominio/condicoes';
import { formatarDataHora, formatarNumero, formatarPercentual } from '../../dominio/formatos';
import { calcularNotaPonderada, notaPonderadaParaOrdenar } from '../../dominio/notaPonderada';
import { parecerVigentePortao2, proximoPassoPortao2, ultimoParecer } from '../../dominio/portao2';
import {
  calcularSemaforo,
  CONSEQUENCIA_SEMAFORO,
  DIMENSOES,
  NOME_DIMENSAO,
  type Dimensao,
  type Nota,
  type Notas,
} from '../../dominio/semaforo';
import { proximoStatusAposParecerPortao1, rotuloAcaoStatus, type Status } from '../../dominio/status';
import { motivoTeto, tetoNotaEconomica } from '../../motor/analises';
import { GerarPdfParecer } from './PdfParecer';
import { useProjeto } from './Projeto';
import estilos from './Parecer.module.css';

const NOME_TIPO: Record<ParecerBanco['tipo'], string> = {
  analista: 'Analista',
  revisor: 'Revisão independente',
  consenso: 'Consenso',
};

export function Parecer() {
  const { projeto, versoes, pareceres, condicoes, recarregar } = useProjeto();
  const [destino, setDestino] = useState<{ para: Status; motivo: string } | null>(null);

  const versaoPerfil = versoes.find((v) => v.fase === 'perfil');
  const versaoProposta = versoes.find((v) => v.fase === 'proposta');
  const p2 = pareceres.filter((p) => p.portao === 2);
  const p1 = pareceres.filter((p) => p.portao === 1);

  return (
    <div className={estilos.tela}>
      {!versaoPerfil && (
        <Aviso tipo="info">
          O parecer do Portão 1 é registrado depois que a <Link to="../ficha">ficha-perfil</Link> é enviada.
        </Aviso>
      )}

      {projeto.status === 'analise_p1' && versaoPerfil && (
        <Portao1 versao={versaoPerfil} aoEscolherDestino={(para, motivo) => setDestino({ para, motivo })} />
      )}

      {(projeto.status === 'analise_p2' || projeto.status === 'revisao_independente') && versaoProposta && (
        <Portao2 versao={versaoProposta} aoEscolherDestino={(para, motivo) => setDestino({ para, motivo })} />
      )}

      {projeto.status === 'aguardando_cgip' && (
        <Aviso tipo="info">
          Portão 2 concluído. Registre a decisão do CGIP na aba <Link to="..">Resumo</Link>.
        </Aviso>
      )}

      {condicoes.length > 0 && (
        <section className={estilos.secao} aria-labelledby="todas-condicoes">
          <h2 id="todas-condicoes" className="titulo-secao">
            Condições
          </h2>
          <ListaCondicoes condicoes={condicoes} aoAtualizar={recarregar} />
        </section>
      )}

      {[
        { titulo: 'Pareceres do Portão 2', lista: p2 },
        { titulo: 'Pareceres do Portão 1', lista: p1 },
      ]
        .filter((g) => g.lista.length > 0)
        .map((g) => (
          <section key={g.titulo} className={estilos.secao} aria-label={g.titulo}>
            <h2 className="titulo-secao">{g.titulo}</h2>
            {g.lista.map((p) => (
              <CartaoParecer key={p.id} parecer={p} versao={versoes.find((v) => v.id === p.versao_id)} />
            ))}
          </section>
        ))}

      {projeto.status === 'revisao_independente' && (
        <p className={estilos.nota}>
          Durante a revisão independente, o parecer do analista fica oculto para quem ainda não registrou a sua revisão.
        </p>
      )}

      {destino && (
        <DialogoStatus
          projetoId={projeto.id}
          de={projeto.status}
          para={destino.para}
          motivoSugerido={destino.motivo}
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

// ---------------------------------------------------------------- Teto do motor

interface TetoEconomica {
  valor: 1 | 2 | 3;
  motivo: string;
  calculadoEm: string;
}

/** Teto sugerido pelo motor: vale quando o último cálculo salvo é a análise custo-benefício completa. */
function useTetoEconomica(): TetoEconomica | null {
  const { avaliacoes } = useProjeto();
  const ultima = avaliacoes[0];
  if (!ultima || ultima.resultados.nivel !== 'completo') return null;
  return { valor: tetoNotaEconomica(ultima.alertas), motivo: motivoTeto(ultima.alertas), calculadoEm: ultima.calculado_em };
}

// ---------------------------------------------------------------- Portão 1

function Portao1({ versao, aoEscolherDestino }: { versao: Versao; aoEscolherDestino: (para: Status, motivo: string) => void }) {
  const { projeto, pareceres, recarregar } = useProjeto();
  const [novo, setNovo] = useState(false);
  const parecer = ultimoParecer(pareceres, versao.id, 1, 'analista');
  const proximo = parecer ? proximoStatusAposParecerPortao1(projeto.porte, parecer.semaforo) : null;

  if (parecer && proximo && !novo) {
    return (
      <Proximo>
        <p>
          Parecer <SeloSemaforo semaforo={parecer.semaforo} />{' '}
          {parecer.semaforo === 'vermelho'
            ? 'leva o projeto para reformulação.'
            : `libera o projeto ${projeto.porte === 'pequeno' ? '(pequeno) para a carteira priorizada' : 'para os estudos do Portão 2'}.`}
        </p>
        <div className={estilos.botoes}>
          <button
            type="button"
            className="botao botao-primario"
            onClick={() => aoEscolherDestino(proximo, `Parecer ${parecer.semaforo} no Portão 1 (versão ${versao.numero})`)}
          >
            {rotuloAcaoStatus('analise_p1', proximo)}
          </button>
          <button type="button" className="botao" onClick={() => setNovo(true)}>
            Registrar outro parecer
          </button>
        </div>
        <p className={estilos.nota}>"Registrar outro parecer" grava um novo para a mesma versão; o anterior continua no histórico.</p>
      </Proximo>
    );
  }

  return (
    <FormularioParecer
      titulo={`Parecer do Portão 1 · versão ${versao.numero} da ficha`}
      explicacao="Cada dimensão recebe uma nota de 0 a 3, sempre com justificativa. No Portão 1, Financeira e Gerencial são preliminares. O semáforo sai das notas."
      preliminares={['financeira', 'gerencial']}
      permiteCondicoes
      registrar={(dados) => registrarParecerPortao1(projeto.id, dados)}
      aoCancelar={parecer ? () => setNovo(false) : undefined}
      aoRegistrar={() => {
        setNovo(false);
        recarregar();
      }}
    />
  );
}

// ---------------------------------------------------------------- Portão 2

function Portao2({ versao, aoEscolherDestino }: { versao: Versao; aoEscolherDestino: (para: Status, motivo: string) => void }) {
  const { projeto, pareceres, recarregar } = useProjeto();
  const { email } = useAuth();
  const [novo, setNovo] = useState(false);
  const [avancando, setAvancando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Divergência e autoria vêm do banco: o revisor não vê o parecer do analista antes de registrar o seu.
  const chave = `p2:${versao.id}:${pareceres.length}:${projeto.status}`;
  const extra = useCarregar(chave, async () => ({
    divergencia: await divergenciaPortao2(versao.id),
    souAnalista: await souAutorAnalistaPortao2(versao.id),
  }));

  if (!extra.dados) {
    return extra.erro ? <Aviso tipo="erro">{extra.erro}</Aviso> : <p role="status">Carregando…</p>;
  }
  const { divergencia, souAnalista } = extra.dados;
  const passo = proximoPassoPortao2({ status: projeto.status, porte: projeto.porte, versaoId: versao.id, pareceres, divergencia });
  const analista = ultimoParecer(pareceres, versao.id, 2, 'analista');
  const revisor = ultimoParecer(pareceres, versao.id, 2, 'revisor');
  const vigente = parecerVigentePortao2(pareceres, versao.id);

  async function avancar() {
    setAvancando(true);
    setErro(null);
    try {
      await avancarPortao2(projeto.id, null);
      recarregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setAvancando(false);
    }
  }

  const botaoAvancar = (rotulo: string) => (
    <button type="button" className="botao botao-primario" onClick={() => void avancar()} disabled={avancando}>
      {avancando ? 'Registrando…' : rotulo}
    </button>
  );

  // ----- Em análise · Portão 2: parecer do analista
  if (projeto.status === 'analise_p2') {
    if (passo.tipo === 'aguardando_parecer_analista' || novo) {
      return (
        <FormularioParecer
          titulo={`Parecer do Portão 2 · versão ${versao.numero} da proposta`}
          explicacao="No Portão 2 a ênfase está nas dimensões Financeira e Gerencial. Cada nota precisa de justificativa; o semáforo sai das notas."
          preliminares={[]}
          permiteCondicoes
          registrar={(dados) => registrarParecerPortao2(projeto.id, 'analista', dados)}
          aoCancelar={analista ? () => setNovo(false) : undefined}
          aoRegistrar={() => {
            setNovo(false);
            recarregar();
          }}
        />
      );
    }
    return (
      <Proximo>
        <p>
          Parecer do analista <SeloSemaforo semaforo={analista?.semaforo ?? null} />.{' '}
          {passo.tipo === 'reformular' && 'Parecer vermelho leva o projeto para reformulação.'}
          {passo.tipo === 'enviar_revisao' && 'Projeto grande: segue para a revisão independente, feita por outro analista da equipe.'}
          {passo.tipo === 'enviar_cgip' && 'Projeto médio: segue para a decisão do CGIP.'}
        </p>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className={estilos.botoes}>
          {passo.tipo === 'reformular' ? (
            <button type="button" className="botao botao-primario" onClick={() => aoEscolherDestino('reformulacao', `${passo.motivo} (versão ${versao.numero})`)}>
              Enviar para reformulação
            </button>
          ) : (
            botaoAvancar(passo.tipo === 'enviar_revisao' ? 'Enviar para revisão independente' : 'Enviar ao CGIP')
          )}
          <button type="button" className="botao" onClick={() => setNovo(true)}>
            Registrar outro parecer
          </button>
        </div>
      </Proximo>
    );
  }

  // ----- Em revisão independente (grandes)
  if (passo.tipo === 'aguardando_revisao') {
    if (souAnalista) {
      return (
        <Aviso tipo="info">
          Você registrou o parecer do analista. A revisão independente precisa ser feita por outro analista da equipe GIIP, que
          dá as notas sem ver as suas. Quando a revisão for registrada, ela aparece aqui.
        </Aviso>
      );
    }
    return (
      <FormularioParecer
        titulo={`Revisão independente · versão ${versao.numero} da proposta`}
        explicacao="Você é o revisor. Dê suas notas sem ver as do analista: o sistema esconde o parecer dele até você registrar o seu. Se alguma dimensão diferir em 2 pontos ou mais, será pedido um parecer de consenso."
        preliminares={[]}
        permiteCondicoes={false}
        registrar={(dados) => registrarParecerPortao2(projeto.id, 'revisor', dados)}
        aoRegistrar={recarregar}
      />
    );
  }

  if (passo.tipo === 'exige_consenso') {
    return (
      <div className={estilos.secao}>
        <Aviso tipo="atencao">
          <strong>Divergência de notas</strong> em {passo.dimensoes.map((d) => NOME_DIMENSAO[d]).join(', ')}: analista e revisor
          diferem em 2 pontos ou mais. Registre o parecer de consenso, com justificativa, antes de seguir para o CGIP. As duas notas
          originais ficam no histórico.
        </Aviso>
        {analista && revisor && <ComparacaoNotas analista={analista} revisor={revisor} divergentes={passo.dimensoes} />}
        <FormularioParecer
          titulo="Parecer de consenso"
          explicacao="Notas acordadas entre analista e revisor, com justificativa de cada dimensão. Este parecer passa a valer."
          preliminares={[]}
          permiteCondicoes
          registrar={(dados) => registrarParecerPortao2(projeto.id, 'consenso', dados)}
          aoRegistrar={recarregar}
        />
      </div>
    );
  }

  return (
    <Proximo>
      <p>
        Revisão registrada{divergencia && divergencia.length === 0 ? ' sem divergência: valem as notas do analista' : ''}. Parecer
        que vale: <SeloSemaforo semaforo={vigente?.semaforo ?? null} /> ({vigente ? NOME_TIPO[vigente.tipo].toLowerCase() : '—'}).
      </p>
      {analista && revisor && <ComparacaoNotas analista={analista} revisor={revisor} divergentes={divergencia ?? []} />}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className={estilos.botoes}>
        {passo.tipo === 'reformular' ? (
          <button type="button" className="botao botao-primario" onClick={() => aoEscolherDestino('reformulacao', `${passo.motivo} (versão ${versao.numero})`)}>
            Enviar para reformulação
          </button>
        ) : (
          botaoAvancar('Enviar ao CGIP')
        )}
      </div>
      {email && revisor?.autor === email && (
        <p className={estilos.nota}>Você registrou esta revisão.</p>
      )}
    </Proximo>
  );
}

function ComparacaoNotas({ analista, revisor, divergentes }: { analista: ParecerBanco; revisor: ParecerBanco; divergentes: Dimensao[] }) {
  const nota = (p: ParecerBanco, d: Dimensao) => p[`nota_${d}`];
  return (
    <table className="tabela">
      <caption className="so-leitor">Notas do analista e do revisor</caption>
      <thead>
        <tr>
          <th scope="col">Dimensão</th>
          <th scope="col" className="direita">
            Analista
          </th>
          <th scope="col" className="direita">
            Revisor
          </th>
          <th scope="col">Situação</th>
        </tr>
      </thead>
      <tbody>
        {DIMENSOES.map((d) => (
          <tr key={d}>
            <th scope="row" className={estilos.dimLinha}>
              {NOME_DIMENSAO[d]}
            </th>
            <td className="direita">{nota(analista, d)}</td>
            <td className="direita">{nota(revisor, d)}</td>
            <td>{divergentes.includes(d) ? <strong className={estilos.divergente}>⚠ Divergência</strong> : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Proximo({ children }: { children: ReactNode }) {
  return (
    <section className={`cartao ${estilos.proximo}`} aria-labelledby="proximo-passo">
      <h2 id="proximo-passo" className="titulo-secao">
        Próximo passo
      </h2>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------- Formulário

interface FormParecer {
  notas: Record<Dimensao, Nota | null>;
  justificativas: Record<Dimensao, string>;
  condicoes: CondicaoNova[];
}

const formVazio = (): FormParecer => ({
  notas: { estrategica: null, economica: null, financeira: null, gerencial: null },
  justificativas: { estrategica: '', economica: '', financeira: '', gerencial: '' },
  condicoes: [],
});

interface PropsFormulario {
  titulo: string;
  explicacao: string;
  preliminares: Dimensao[];
  permiteCondicoes: boolean;
  registrar: (dados: DadosParecer) => Promise<string>;
  aoCancelar?: () => void;
  aoRegistrar: () => void;
}

interface FormParecerTeto {
  justAcimaTeto: string;
}

function FormularioParecer({ titulo, explicacao, preliminares, permiteCondicoes, registrar, aoCancelar, aoRegistrar }: PropsFormulario) {
  const { pesos } = useParametros();
  const teto = useTetoEconomica();
  const { control, register, handleSubmit } = useForm<FormParecer & FormParecerTeto>({
    defaultValues: { ...formVazio(), justAcimaTeto: '' },
  });
  const condicoes = useFieldArray({ control, name: 'condicoes' });
  const valores = useWatch({ control }) as FormParecer & FormParecerTeto;
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [tentou, setTentou] = useState(false);

  const notas = valores.notas;
  const acimaDoTeto = teto !== null && notas.economica !== null && notas.economica !== undefined && notas.economica > teto.valor;
  const completas = DIMENSOES.every((d) => notas[d] !== null && notas[d] !== undefined);
  const notasValidas = completas ? (notas as Notas) : null;
  const semaforo = notasValidas ? calcularSemaforo(notasValidas) : null;
  const notaPonderada = notasValidas ? calcularNotaPonderada(notasValidas, pesos) : null;
  const pedeCondicoes = permiteCondicoes && semaforo === 'amarelo';

  const pendencias: string[] = [];
  for (const d of DIMENSOES) {
    if (notas[d] === null || notas[d] === undefined) pendencias.push(`Dê a nota da dimensão ${NOME_DIMENSAO[d]}.`);
    if (!valores.justificativas[d]?.trim()) pendencias.push(`Escreva a justificativa da dimensão ${NOME_DIMENSAO[d]}.`);
  }
  if (acimaDoTeto && !valores.justAcimaTeto?.trim()) {
    pendencias.push(`A nota Econômica está acima do teto sugerido pelo motor (${teto!.valor}): justifique.`);
  }
  if (pedeCondicoes) {
    if (valores.condicoes.length === 0) pendencias.push('Parecer amarelo exige ao menos uma condição.');
    valores.condicoes.forEach((c, i) => {
      const p = pendenciasCondicao(c);
      if (p.length) pendencias.push(`Condição ${i + 1}: ${p.join(', ')}.`);
    });
  }

  async function enviar(dados: FormParecer & FormParecerTeto) {
    setTentou(true);
    if (pendencias.length > 0 || !notasValidas || notaPonderada === null) return;
    setEnviando(true);
    setErro(null);
    try {
      await registrar({
        notas: notasValidas,
        justificativas: dados.justificativas,
        notaPonderada,
        pesos,
        condicoes: pedeCondicoes ? dados.condicoes : [],
        teto: teto?.valor ?? null,
        justAcimaTeto: acimaDoTeto ? dados.justAcimaTeto : '',
      });
      aoRegistrar();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <form className={estilos.formulario} onSubmit={handleSubmit(enviar)} noValidate>
      <header className={estilos.cabeca}>
        <h2 className="titulo-secao">{titulo}</h2>
        <p className={estilos.nota}>{explicacao}</p>
      </header>

      {DIMENSOES.map((d) => (
        <fieldset key={d} className={estilos.dimensao}>
          <legend className={estilos.legenda}>
            {NOME_DIMENSAO[d]}
            {preliminares.includes(d) && <span className={estilos.preliminar}>preliminar</span>}
          </legend>
          <div className={estilos.linhaNota}>
            <Controller
              control={control}
              name={`notas.${d}`}
              render={({ field }) => (
                <div className={estilos.notas} role="radiogroup" aria-label={`Nota da dimensão ${NOME_DIMENSAO[d]}`}>
                  {([0, 1, 2, 3] as const).map((n) => (
                    <label key={n} className={`${estilos.nota03} ${field.value === n ? estilos.notaEscolhida : ''}`}>
                      <input type="radio" name={`nota-${d}`} value={n} checked={field.value === n} onChange={() => field.onChange(n)} />
                      {n}
                    </label>
                  ))}
                </div>
              )}
            />
            <Regua dimensao={d} nota={notas[d] ?? null} />
          </div>
          <label htmlFor={`just-${d}`} className="rotulo">
            Justificativa (obrigatória)
          </label>
          <textarea id={`just-${d}`} className="entrada" rows={3} {...register(`justificativas.${d}`)} />
          {d === 'economica' && teto && (
            <div className={estilos.teto}>
              <p>
                <strong>Teto sugerido pelo motor: {teto.valor}</strong> · {teto.motivo}{' '}
                <span className={estilos.nota}>(cálculo salvo em {formatarDataHora(teto.calculadoEm)})</span>
              </p>
              {acimaDoTeto && (
                <>
                  <label htmlFor="just-acima-teto" className="rotulo">
                    Justificativa da nota acima do teto (obrigatória)
                  </label>
                  <textarea id="just-acima-teto" className="entrada" rows={2} {...register('justAcimaTeto')} />
                </>
              )}
            </div>
          )}
        </fieldset>
      ))}

      <section className={`cartao ${estilos.resultado}`} aria-live="polite" aria-labelledby="resultado-parecer">
        <h3 id="resultado-parecer" className="rotulo">
          Resultado
        </h3>
        <div className={estilos.linhaResultado}>
          <div>
            <span className="rotulo">Semáforo</span>
            <div>{semaforo ? <SeloSemaforo semaforo={semaforo} /> : <span className={estilos.nota}>Dê as 4 notas</span>}</div>
          </div>
          <div>
            <span className="rotulo">Nota ponderada</span>
            <div className="numero">
              {notaPonderada === null
                ? '—'
                : semaforo === 'vermelho'
                  ? `${formatarNumero(notaPonderada, 1)} (não ordena: vermelho)`
                  : formatarNumero(notaPonderada, 1)}
            </div>
          </div>
          <div>
            <span className="rotulo">Pesos vigentes</span>
            <div className={estilos.nota}>{DIMENSOES.map((d) => `${NOME_DIMENSAO[d]} ${formatarPercentual(pesos[d], 0)}`).join(' · ')}</div>
          </div>
        </div>
        {semaforo && <p className={estilos.nota}>{CONSEQUENCIA_SEMAFORO[semaforo]}</p>}
        {semaforo === 'amarelo' && !permiteCondicoes && (
          <p className={estilos.nota}>As condições do amarelo são registradas pelo analista ou no consenso.</p>
        )}
      </section>

      {pedeCondicoes && (
        <section className={estilos.secao} aria-labelledby="condicoes-amarelo">
          <h3 id="condicoes-amarelo" className="titulo-secao">
            Condições do amarelo
          </h3>
          <p className={estilos.nota}>Pelo menos uma. Condição em aberto bloqueia o envio ao próximo portão e a entrada na LOA.</p>
          {condicoes.fields.map((c, i) => (
            <div key={c.id} className={`cartao ${estilos.condicao}`}>
              <div className={estilos.campoCondicao} style={{ gridColumn: '1 / -1' }}>
                <label htmlFor={`cond-desc-${i}`} className="rotulo">
                  Descrição
                </label>
                <textarea id={`cond-desc-${i}`} className="entrada" rows={2} {...register(`condicoes.${i}.descricao`)} />
              </div>
              <div className={estilos.campoCondicao}>
                <label htmlFor={`cond-dim-${i}`} className="rotulo">
                  Dimensão
                </label>
                <select id={`cond-dim-${i}`} className="entrada" {...register(`condicoes.${i}.dimensao`)}>
                  <option value="">Escolha…</option>
                  {DIMENSOES.map((d) => (
                    <option key={d} value={d}>
                      {NOME_DIMENSAO[d]}
                    </option>
                  ))}
                </select>
              </div>
              <div className={estilos.campoCondicao}>
                <label htmlFor={`cond-prazo-${i}`} className="rotulo">
                  Prazo
                </label>
                <input id={`cond-prazo-${i}`} type="date" className="entrada" {...register(`condicoes.${i}.prazo`)} />
              </div>
              <div className={estilos.campoCondicao}>
                <label htmlFor={`cond-resp-${i}`} className="rotulo">
                  Responsável no órgão
                </label>
                <input id={`cond-resp-${i}`} className="entrada" {...register(`condicoes.${i}.responsavel`)} />
              </div>
              <div className={estilos.removerCondicao}>
                <button type="button" className="botao-link" onClick={() => condicoes.remove(i)}>
                  Remover condição
                </button>
              </div>
            </div>
          ))}
          <div>
            <button
              type="button"
              className="botao botao-pequeno"
              onClick={() => condicoes.append({ descricao: '', dimensao: '', prazo: '', responsavel: '' })}
            >
              Adicionar condição
            </button>
          </div>
        </section>
      )}

      {tentou && pendencias.length > 0 && (
        <Aviso tipo="erro">
          <p>Antes de registrar:</p>
          <ul className={estilos.listaPendencias}>
            {pendencias.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Aviso>
      )}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      <div className={estilos.botoes}>
        {aoCancelar && (
          <button type="button" className="botao" onClick={aoCancelar} disabled={enviando}>
            Cancelar
          </button>
        )}
        <button type="submit" className="botao botao-primario" disabled={enviando}>
          {enviando ? 'Registrando…' : 'Registrar parecer'}
        </button>
      </div>
      <p className={estilos.nota}>O parecer registrado não pode ser alterado nem apagado.</p>
    </form>
  );
}

// ---------------------------------------------------------------- Cartão do parecer

function CartaoParecer({ parecer: p, versao }: { parecer: ParecerBanco; versao?: Versao }) {
  const { recarregar } = useProjeto();
  const nota = notaPonderadaParaOrdenar(p.nota_ponderada, p.semaforo);
  return (
    <article className={`cartao ${estilos.cartaoParecer}`}>
      <header className={estilos.cabecaCartao}>
        <SeloSemaforo semaforo={p.semaforo} />
        <strong>{NOME_TIPO[p.tipo]}</strong>
        <span className={estilos.nota}>
          Portão {p.portao} · versão {versao?.numero ?? '?'} · {p.autor} · {formatarDataHora(p.criado_em)}
        </span>
        <span className={`numero ${estilos.notaPonderada}`}>Nota ponderada: {nota === null ? '—' : formatarNumero(nota, 1)}</span>
      </header>
      <table className="tabela">
        <thead>
          <tr>
            <th scope="col">Dimensão</th>
            <th scope="col" className="direita">
              Nota
            </th>
            <th scope="col">Justificativa</th>
          </tr>
        </thead>
        <tbody>
          {DIMENSOES.map((d) => (
            <tr key={d}>
              <th scope="row" className={estilos.dimLinha}>
                {NOME_DIMENSAO[d]}
                {p.preliminar_fin_ger && (d === 'financeira' || d === 'gerencial') && <span className={estilos.preliminar}>preliminar</span>}
              </th>
              <td className="direita">{p[`nota_${d}`]}</td>
              <td className={estilos.justificativa}>{p[`just_${d}`]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {p.teto_economica != null && p.teto_economica < 3 && (
        <p className={estilos.nota}>
          Teto sugerido pelo motor para a Econômica: {p.teto_economica}
          {p.just_acima_teto ? ` · nota acima do teto, justificada: ${p.just_acima_teto}` : ''}
        </p>
      )}
      <div className={estilos.botoes}>
        {p.pdf_caminho ? (
          <BotaoBaixar caminho={p.pdf_caminho} nome={`parecer ${p.id}`} rotulo="Baixar PDF do parecer" />
        ) : (
          <GerarPdfParecer parecer={p} versao={versao} aoGerar={recarregar} />
        )}
      </div>
    </article>
  );
}
