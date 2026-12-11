import { useEffect, useMemo, useState } from 'react';
import { useParametros } from '../../app/ParametrosProvider';
import { Aviso } from '../../componentes/Aviso';
import { salvarAvaliacao } from '../../dados/avaliacoes';
import { mensagemDeErro } from '../../dados/cliente';
import { normalizarFicha } from '../../dominio/fichaPerfil';
import { formatarDataHora, formatarMoeda, formatarPercentual } from '../../dominio/formatos';
import { normalizarProposta, propostaTemConteudo } from '../../dominio/proposta';
import { calc } from '../../motor/motor';
import {
  alertasDoNivel,
  casoParaCalculo,
  completarCaso,
  NOME_NIVEL,
  niveisPermitidos,
  nivelMinimo,
  resumirResultados,
  type EntradasAvaliacao,
  type Nivel,
} from '../../motor/niveis';
import { categoriasDeCusto, parametrosDoMotor } from '../../motor/parametros';
import { entradasIniciais } from '../../motor/preenchimento';
import type { ResultadoMotor } from '../../motor/tipos';
import { CampoNum, Secao, type Atualizar } from './avaliacao/editores';
import { Bibliotecas, EntradasBeneficios } from './avaliacao/EntradasBeneficios';
import { EntradasAlternativas, EntradasCustos } from './avaliacao/EntradasCustos';
import { EntradasContexto } from './avaliacao/EntradasContexto';
import { EntradasPequeno } from './avaliacao/EntradasPequeno';
import { Resultados } from './avaliacao/Resultados';
import { useProjeto } from './Projeto';
import estilos from './Avaliacao.module.css';

/** Projeto · Avaliação econômica: entradas conforme o nível, resultados ao vivo e "Salvar cálculo". */
export function Avaliacao() {
  const { projeto, versoes, avaliacoes, recarregar } = useProjeto();
  const parametros = useParametros();
  const par = useMemo(() => parametrosDoMotor(parametros.brutos), [parametros.brutos]);
  const categorias = useMemo(() => categoriasDeCusto(par), [par]);
  const editavel = projeto.status !== 'arquivado';
  const ultima = avaliacoes[0];
  const anoAtual = new Date().getFullYear();

  const [entradas, setEntradas] = useState<EntradasAvaliacao>(() => {
    if (ultima) return { ...ultima.entradas, caso: completarCaso(ultima.entradas.caso, anoAtual) };
    const ficha = versoes.find((v) => v.fase === 'perfil');
    const proposta = versoes.find((v) => v.fase === 'proposta');
    return entradasIniciais(
      nivelMinimo(projeto.porte),
      anoAtual,
      normalizarFicha(ficha ? ficha.conteudo.campos : projeto.rascunho_perfil),
      proposta
        ? normalizarProposta(proposta.conteudo)
        : propostaTemConteudo(projeto.rascunho_proposta)
          ? normalizarProposta(projeto.rascunho_proposta)
          : null,
    );
  });
  const [salvoComo, setSalvoComo] = useState(() => (ultima ? JSON.stringify(entradas) : ''));
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const alterado = JSON.stringify(entradas) !== salvoComo;

  useEffect(() => {
    if (!alterado || !salvoComo) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [alterado, salvoComo]);

  const atualizar: Atualizar = (mudar) =>
    setEntradas((atual) => {
      const copia = structuredClone(atual);
      mudar(copia);
      return copia;
    });

  const caso = useMemo(() => casoParaCalculo(entradas), [entradas]);
  const calculo = useMemo((): { R: ResultadoMotor | null; erro: string | null } => {
    try {
      return { R: calc(structuredClone(caso), par), erro: null };
    } catch (e) {
      return { R: null, erro: e instanceof Error ? e.message : 'Erro no cálculo.' };
    }
  }, [caso, par]);

  const permitidos = niveisPermitidos(projeto.porte);
  const minimo = nivelMinimo(projeto.porte);
  const horizonte = Math.max(1, Math.min(20, Number(entradas.caso.param_proj.horizonte) || 10));
  const altsAtivas = (['A1', 'A2', 'A3', 'A4'] as const).filter((_, i) => entradas.caso.alts[i]?.nome);
  const versaoAtual = versoes.find((v) => v.fase === 'proposta') ?? versoes.find((v) => v.fase === 'perfil');

  async function salvar() {
    if (!calculo.R) return;
    setSalvando(true);
    setMensagem(null);
    try {
      await salvarAvaliacao({
        projetoId: projeto.id,
        versaoId: versaoAtual?.id ?? null,
        entradas,
        resultados: resumirResultados(entradas.nivel, calculo.R),
        alertas: alertasDoNivel(entradas.nivel, calculo.R),
        parametros: par,
      });
      setSalvoComo(JSON.stringify(entradas));
      setMensagem({ tipo: 'sucesso', texto: 'Cálculo salvo no histórico do projeto.' });
      recarregar();
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setSalvando(false);
    }
  }

  const R = calculo.R;
  const rec = R?.rec;

  return (
    <div className={estilos.tela}>
      <div className={estilos.barra}>
        <div className={estilos.nivel}>
          <label htmlFor="nivel" className="rotulo">
            Nível da avaliação
          </label>
          <select
            id="nivel"
            className="entrada"
            value={entradas.nivel}
            disabled={!editavel}
            onChange={(ev) => atualizar((e) => void (e.nivel = ev.target.value as Nivel))}
          >
            {permitidos.map((n) => (
              <option key={n} value={n}>
                {NOME_NIVEL[n]}
                {n === minimo ? ' · mínimo do porte' : ''}
              </option>
            ))}
          </select>
        </div>
        <div className={estilos.resumoBarra} aria-live="polite">
          {rec && entradas.nivel === 'completo' && (
            <span>
              {rec.a}: VPL <strong>{formatarMoeda(rec.vpl)}</strong> · TIR {formatarPercentual(rec.tir)}
            </span>
          )}
          {rec && entradas.nivel !== 'completo' && (
            <span>
              Menor custo: {rec.a} · <strong>{rec.caeb == null ? formatarMoeda(rec.cae) + ' por ano' : formatarMoeda(rec.caeb) + ' por beneficiário/ano'}</strong>
            </span>
          )}
          {ultima && (
            <span className={estilos.ajuda}>
              Último cálculo salvo: {formatarDataHora(ultima.calculado_em)} por {ultima.calculado_por}
            </span>
          )}
        </div>
        {editavel && (
          <div className={estilos.botoes}>
            {alterado && <span className={estilos.naoSalvo}>Alterações não salvas</span>}
            <button type="button" className="botao botao-primario" onClick={() => void salvar()} disabled={salvando || !R}>
              {salvando ? 'Salvando…' : 'Salvar cálculo'}
            </button>
          </div>
        )}
      </div>

      {mensagem && <Aviso tipo={mensagem.tipo}>{mensagem.texto}</Aviso>}
      {calculo.erro && <Aviso tipo="erro">Não foi possível calcular: {calculo.erro}</Aviso>}
      <p className={estilos.ajuda}>
        Valores em reais constantes do ano base, a preços de mercado; o motor converte a preços sociais pelos fatores de conversão.
        Taxa social de desconto de {formatarPercentual(par.tsd)} (tela Parâmetros). Cada "Salvar cálculo" grava uma linha nova,
        com a cópia dos parâmetros usados.
      </p>

      <fieldset disabled={!editavel} className={estilos.conteudo}>
        <Secao titulo="Período">
          <div className={estilos.grade}>
            <CampoNum id="p-ano" ano rotulo="Ano base (ano 0)" casas={0} valor={entradas.caso.param_proj.ano_base} aoMudar={(v) => atualizar((e) => void (e.caso.param_proj.ano_base = v))} />
            <CampoNum id="p-h" rotulo="Horizonte (anos, até 20)" casas={0} valor={entradas.caso.param_proj.horizonte} aoMudar={(v) => atualizar((e) => void (e.caso.param_proj.horizonte = v))} />
            {entradas.nivel === 'completo' && (
              <CampoNum id="p-tp" rotulo="Taxa privada (fração, fluxo privado)" casas={4} valor={entradas.caso.param_proj.taxa_priv} aoMudar={(v) => atualizar((e) => void (e.caso.param_proj.taxa_priv = v))} />
            )}
          </div>
        </Secao>

        {entradas.nivel === 'pequeno' ? (
          <Secao titulo="Alternativas" ajuda="Investimento, custeio anual e beneficiários por alternativa.">
            <EntradasPequeno simples={entradas.simples ?? []} categorias={categorias} atualizar={atualizar} />
          </Secao>
        ) : (
          <>
            <Secao titulo="Alternativas">
              <EntradasAlternativas caso={entradas.caso} atualizar={atualizar} comBiblioteca={entradas.nivel === 'completo'} />
            </Secao>
            <Secao titulo="Itens de custo" ajuda="Por alternativa, tipo, categoria e período.">
              <EntradasCustos caso={entradas.caso} categorias={categorias} atualizar={atualizar} />
            </Secao>
          </>
        )}

        {entradas.nivel === 'completo' && (
          <>
            <Secao titulo="Benefícios">
              <EntradasBeneficios caso={entradas.caso} atualizar={atualizar} />
            </Secao>
            <Bibliotecas caso={entradas.caso} atualizar={atualizar} />
            <EntradasContexto caso={entradas.caso} atualizar={atualizar} horizonte={horizonte} altsAtivas={altsAtivas} />
          </>
        )}
      </fieldset>

      <section className={estilos.secaoResultados} aria-labelledby="titulo-resultados">
        <h2 id="titulo-resultados" className="titulo-secao">
          Resultados
        </h2>
        {R && <Resultados nivel={entradas.nivel} R={R} caso={caso} par={par} atualizar={atualizar} editavel={editavel} />}
      </section>

      {avaliacoes.length > 0 && (
        <details className={estilos.historico}>
          <summary>Cálculos salvos ({avaliacoes.length})</summary>
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Quando</th>
                <th scope="col">Quem</th>
                <th scope="col">Nível</th>
                <th scope="col">Recomendada</th>
                <th scope="col">Alertas</th>
              </tr>
            </thead>
            <tbody>
              {avaliacoes.map((a) => (
                <tr key={a.id}>
                  <td>{formatarDataHora(a.calculado_em)}</td>
                  <td>{a.calculado_por}</td>
                  <td>{NOME_NIVEL[a.resultados.nivel] ?? a.resultados.nivel}</td>
                  <td>{a.resultados.recomendada ?? '—'}</td>
                  <td>
                    {a.resultados.semaforo_alertas
                      ? `${a.resultados.semaforo_alertas.cr} crítico(s), ${a.resultados.semaforo_alertas.at} de atenção`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}
