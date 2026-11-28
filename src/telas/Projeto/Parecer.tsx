import { useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useParametros } from '../../app/ParametrosProvider';
import { Aviso } from '../../componentes/Aviso';
import { DialogoStatus } from '../../componentes/DialogoStatus';
import { ListaCondicoes } from '../../componentes/ListaCondicoes';
import { Regua } from '../../componentes/Regua';
import { SeloSemaforo } from '../../componentes/Selos';
import { mensagemDeErro } from '../../dados/cliente';
import { registrarParecerPortao1, type Parecer as ParecerBanco, type Versao } from '../../dados/projetos';
import { pendenciasCondicao, type CondicaoNova } from '../../dominio/condicoes';
import { formatarDataHora, formatarNumero, formatarPercentual } from '../../dominio/formatos';
import { calcularNotaPonderada, notaPonderadaParaOrdenar } from '../../dominio/notaPonderada';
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
import { useProjeto } from './Projeto';
import estilos from './Parecer.module.css';

const PRELIMINARES: Dimensao[] = ['financeira', 'gerencial'];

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

export function Parecer() {
  const { projeto, versoes, pareceres, condicoes, recarregar } = useProjeto();
  const [novoParecer, setNovoParecer] = useState(false);
  const [destino, setDestino] = useState<Status | null>(null);

  const versao = versoes.find((v) => v.fase === 'perfil');
  const pareceresP1 = pareceres.filter((p) => p.portao === 1);
  const parecerDaVersao = pareceresP1.find((p) => p.versao_id === versao?.id);
  const emAnalise = projeto.status === 'analise_p1';
  const proximo = parecerDaVersao ? proximoStatusAposParecerPortao1(projeto.porte, parecerDaVersao.semaforo) : null;

  return (
    <div className={estilos.tela}>
      {!versao && (
        <Aviso tipo="info">
          O parecer do Portão 1 é registrado depois que a <Link to="../ficha">ficha-perfil</Link> é enviada.
        </Aviso>
      )}

      {emAnalise && parecerDaVersao && proximo && !novoParecer && (
        <section className={`cartao ${estilos.proximo}`} aria-labelledby="proximo-status">
          <h2 id="proximo-status" className="titulo-secao">
            Próximo passo
          </h2>
          <p>
            Parecer <SeloSemaforo semaforo={parecerDaVersao.semaforo} />{' '}
            {parecerDaVersao.semaforo === 'vermelho'
              ? 'leva o projeto para reformulação.'
              : `libera o projeto ${projeto.porte === 'pequeno' ? '(pequeno) para a carteira priorizada' : 'para os estudos do Portão 2'}.`}
          </p>
          <div className={estilos.botoes}>
            <button type="button" className="botao botao-primario" onClick={() => setDestino(proximo)}>
              {rotuloAcaoStatus('analise_p1', proximo)}
            </button>
            <button type="button" className="botao" onClick={() => setNovoParecer(true)}>
              Registrar outro parecer
            </button>
          </div>
          <p className={estilos.nota}>
            "Registrar outro parecer" grava um novo parecer para a mesma versão; o anterior continua no histórico.
          </p>
        </section>
      )}

      {emAnalise && versao && (!parecerDaVersao || novoParecer) && (
        <FormularioParecer
          versao={versao}
          aoCancelar={parecerDaVersao ? () => setNovoParecer(false) : undefined}
          aoRegistrar={() => {
            setNovoParecer(false);
            recarregar();
          }}
        />
      )}

      {condicoes.length > 0 && (
        <section className={estilos.secao} aria-labelledby="todas-condicoes">
          <h2 id="todas-condicoes" className="titulo-secao">
            Condições
          </h2>
          <ListaCondicoes condicoes={condicoes} aoAtualizar={recarregar} />
        </section>
      )}

      {pareceresP1.length > 0 && (
        <section className={estilos.secao} aria-labelledby="pareceres-registrados">
          <h2 id="pareceres-registrados" className="titulo-secao">
            Pareceres registrados
          </h2>
          {pareceresP1.map((p) => (
            <CartaoParecer key={p.id} parecer={p} versao={versoes.find((v) => v.id === p.versao_id)} />
          ))}
        </section>
      )}

      {destino && (
        <DialogoStatus
          projetoId={projeto.id}
          de={projeto.status}
          para={destino}
          motivoSugerido={
            parecerDaVersao
              ? `Parecer ${parecerDaVersao.semaforo} no Portão 1 (versão ${versao?.numero ?? '?'})`
              : ''
          }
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

function FormularioParecer({
  versao,
  aoCancelar,
  aoRegistrar,
}: {
  versao: Versao;
  aoCancelar?: () => void;
  aoRegistrar: () => void;
}) {
  const { projeto } = useProjeto();
  const { pesos } = useParametros();
  const { control, register, handleSubmit } = useForm<FormParecer>({ defaultValues: formVazio() });
  const condicoes = useFieldArray({ control, name: 'condicoes' });
  const valores = useWatch({ control }) as FormParecer;
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [tentou, setTentou] = useState(false);

  const notas = valores.notas;
  const completas = DIMENSOES.every((d) => notas[d] !== null && notas[d] !== undefined);
  const notasValidas = completas ? (notas as Notas) : null;
  const semaforo = notasValidas ? calcularSemaforo(notasValidas) : null;
  const notaPonderada = notasValidas ? calcularNotaPonderada(notasValidas, pesos) : null;

  const pendencias: string[] = [];
  for (const d of DIMENSOES) {
    if (notas[d] === null || notas[d] === undefined) pendencias.push(`Dê a nota da dimensão ${NOME_DIMENSAO[d]}.`);
    if (!valores.justificativas[d]?.trim()) pendencias.push(`Escreva a justificativa da dimensão ${NOME_DIMENSAO[d]}.`);
  }
  if (semaforo === 'amarelo') {
    if (valores.condicoes.length === 0) pendencias.push('Parecer amarelo exige ao menos uma condição.');
    valores.condicoes.forEach((c, i) => {
      const p = pendenciasCondicao(c);
      if (p.length) pendencias.push(`Condição ${i + 1}: ${p.join(', ')}.`);
    });
  }

  async function registrar(dados: FormParecer) {
    setTentou(true);
    if (pendencias.length > 0 || !notasValidas || notaPonderada === null) return;
    setEnviando(true);
    setErro(null);
    try {
      await registrarParecerPortao1(projeto.id, {
        notas: notasValidas,
        justificativas: dados.justificativas,
        notaPonderada,
        pesos,
        condicoes: semaforo === 'amarelo' ? dados.condicoes : [],
      });
      aoRegistrar();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <form className={estilos.formulario} onSubmit={handleSubmit(registrar)} noValidate>
      <header className={estilos.cabeca}>
        <h2 className="titulo-secao">Parecer do Portão 1 · versão {versao.numero} da ficha</h2>
        <p className={estilos.nota}>
          Cada dimensão recebe uma nota de 0 a 3, sempre com justificativa. No Portão 1, Financeira e Gerencial são
          preliminares. O semáforo sai das notas.
        </p>
      </header>

      {DIMENSOES.map((d) => (
        <fieldset key={d} className={estilos.dimensao}>
          <legend className={estilos.legenda}>
            {NOME_DIMENSAO[d]}
            {PRELIMINARES.includes(d) && <span className={estilos.preliminar}>preliminar</span>}
          </legend>
          <div className={estilos.linhaNota}>
            <Controller
              control={control}
              name={`notas.${d}`}
              render={({ field }) => (
                <div className={estilos.notas} role="radiogroup" aria-label={`Nota da dimensão ${NOME_DIMENSAO[d]}`}>
                  {([0, 1, 2, 3] as const).map((n) => (
                    <label key={n} className={`${estilos.nota03} ${field.value === n ? estilos.notaEscolhida : ''}`}>
                      <input
                        type="radio"
                        name={`nota-${d}`}
                        value={n}
                        checked={field.value === n}
                        onChange={() => field.onChange(n)}
                      />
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
            <div className={estilos.nota}>
              {DIMENSOES.map((d) => `${NOME_DIMENSAO[d]} ${formatarPercentual(pesos[d], 0)}`).join(' · ')}
            </div>
          </div>
        </div>
        {semaforo && <p className={estilos.nota}>{CONSEQUENCIA_SEMAFORO[semaforo]}</p>}
      </section>

      {semaforo === 'amarelo' && (
        <section className={estilos.secao} aria-labelledby="condicoes-amarelo">
          <h3 id="condicoes-amarelo" className="titulo-secao">
            Condições do amarelo
          </h3>
          <p className={estilos.nota}>
            Pelo menos uma. Condição em aberto bloqueia o envio ao próximo portão e a entrada na LOA.
          </p>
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

function CartaoParecer({ parecer: p, versao }: { parecer: ParecerBanco; versao?: Versao }) {
  const notas: Record<Dimensao, { nota: Nota; just: string }> = {
    estrategica: { nota: p.nota_estrategica, just: p.just_estrategica },
    economica: { nota: p.nota_economica, just: p.just_economica },
    financeira: { nota: p.nota_financeira, just: p.just_financeira },
    gerencial: { nota: p.nota_gerencial, just: p.just_gerencial },
  };
  const nota = notaPonderadaParaOrdenar(p.nota_ponderada, p.semaforo);
  return (
    <article className={`cartao ${estilos.cartaoParecer}`}>
      <header className={estilos.cabecaCartao}>
        <SeloSemaforo semaforo={p.semaforo} />
        <span className={estilos.nota}>
          Portão {p.portao} · versão {versao?.numero ?? '?'} · {p.autor} · {formatarDataHora(p.criado_em)}
        </span>
        <span className={`numero ${estilos.notaPonderada}`}>
          Nota ponderada: {nota === null ? '—' : formatarNumero(nota, 1)}
        </span>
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
                {p.preliminar_fin_ger && PRELIMINARES.includes(d) && <span className={estilos.preliminar}>preliminar</span>}
              </th>
              <td className="direita">{notas[d].nota}</td>
              <td className={estilos.justificativa}>{notas[d].just}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}

