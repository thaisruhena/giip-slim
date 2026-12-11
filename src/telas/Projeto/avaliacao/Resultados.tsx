import { formatarMoeda, formatarNumero, formatarPercentual } from '../../../dominio/formatos';
import { motivoTeto, sensibilidade, tetoNotaEconomica, valoresCriticos } from '../../../motor/analises';
import type { Nivel } from '../../../motor/niveis';
import type { Alerta, Caso, ParametrosMotor, ResultadoMotor } from '../../../motor/tipos';
import estilos from '../Avaliacao.module.css';
import type { Atualizar } from './editores';

const fmt = (v: number | null | undefined) => formatarMoeda(v ?? null);

function faixaTir(tir: number | null, par: ParametrosMotor): string {
  if (tir == null) return 'não calculável';
  if (tir < par.f1) return 'inviável';
  if (tir < par.tsd) return 'inviável em princípio';
  if (tir < par.f3) return 'viável com análise de risco';
  return 'viável';
}

export function Resultados({
  nivel,
  R,
  caso,
  par,
  atualizar,
  editavel,
}: {
  nivel: Nivel;
  R: ResultadoMotor;
  caso: Caso;
  par: ParametrosMotor;
  atualizar: Atualizar;
  editavel: boolean;
}) {
  const ativas = R.alts.filter((o) => o.act);
  if (ativas.length === 0) {
    return <p className={estilos.ajuda}>Dê nome a pelo menos uma alternativa para ver os resultados.</p>;
  }

  if (nivel !== 'completo') {
    return (
      <div className={estilos.resultados}>
        <table className="tabela">
          <caption className={estilos.legenda}>Custo-efetividade a preços sociais · TSD {formatarPercentual(par.tsd)} · {R.H} anos</caption>
          <thead>
            <tr>
              <th scope="col">Alternativa</th>
              <th scope="col" className="direita">
                VAC social
              </th>
              <th scope="col" className="direita">
                CAE social (por ano)
              </th>
              <th scope="col" className="direita">
                Beneficiários
              </th>
              <th scope="col" className="direita">
                Custo por beneficiário por ano
              </th>
              <th scope="col" className="direita">
                Ranking
              </th>
            </tr>
          </thead>
          <tbody>
            {ativas.map((o) => (
              <tr key={o.a} className={o.rank === 1 ? estilos.recomendada : undefined}>
                <th scope="row" className={estilos.linhaRotulo}>
                  {o.a} · {o.nome}
                </th>
                <td className="direita">{fmt(o.vac)}</td>
                <td className="direita">{fmt(o.cae)}</td>
                <td className="direita">{o.nb ? formatarNumero(o.nb, 0) : '—'}</td>
                <td className="direita">
                  <strong>{o.caeb == null ? 'informe os beneficiários' : fmt(o.caeb)}</strong>
                </td>
                <td className="direita">{o.rank}º</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={estilos.ajuda}>Ranking pelo menor CAE social (custo-eficiência).</p>
      </div>
    );
  }

  const rec = R.rec;
  const sens = rec ? sensibilidade(caso, par, rec.a) : [];
  const crit = rec ? valoresCriticos(rec) : null;
  const teto = tetoNotaEconomica(R.alerts);

  return (
    <div className={estilos.resultados}>
      <div className={estilos.rolagem}>
        <table className="tabela">
          <caption className={estilos.legenda}>
            Análise custo-benefício a preços sociais · TSD {formatarPercentual(par.tsd)} · {R.H} anos (até {R.anoFim})
          </caption>
          <thead>
            <tr>
              <th scope="col">Alternativa</th>
              <th scope="col" className="direita">
                VPL social
              </th>
              <th scope="col" className="direita">
                TIR social
              </th>
              <th scope="col" className="direita">
                B/C
              </th>
              <th scope="col" className="direita">
                IVAN
              </th>
              <th scope="col" className="direita">
                VAC
              </th>
              <th scope="col" className="direita">
                CAE por benef.
              </th>
              <th scope="col" className="direita">
                VPL privado
              </th>
              <th scope="col">Matriz social × privado</th>
              <th scope="col" className="direita">
                Ranking
              </th>
            </tr>
          </thead>
          <tbody>
            {ativas.map((o) => (
              <tr key={o.a} className={o.rank === 1 ? estilos.recomendada : undefined}>
                <th scope="row" className={estilos.linhaRotulo}>
                  {o.a} · {o.nome}
                  {o.rank === 1 && <span className={estilos.selo}>recomendada</span>}
                </th>
                <td className="direita">
                  <strong>{fmt(o.vpl)}</strong>
                </td>
                <td className="direita" title={faixaTir(o.tir, par)}>
                  {formatarPercentual(o.tir)}
                </td>
                <td className="direita">{o.bc == null ? '—' : formatarNumero(o.bc, 2)}</td>
                <td className="direita">{o.ivan == null ? '—' : formatarNumero(o.ivan, 2)}</td>
                <td className="direita">{fmt(o.vac)}</td>
                <td className="direita">{o.caeb == null ? '—' : fmt(o.caeb)}</td>
                <td className="direita">{fmt(o.vplp)}</td>
                <td>{o.quad}</td>
                <td className="direita">{o.rank}º</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rec && (
        <>
          {rec.pvr != null && rec.pvr > 0.25 && (
            <div className={`${estilos.destaque} ${rec.pvr > 0.5 ? estilos.destaqueCritico : ''}`} role="note">
              <strong>
                {formatarPercentual(rec.pvr, 0)} do VPL de {rec.a} vem do valor residual dos benefícios
              </strong>{' '}
              (benefícios posteriores a {R.anoFim}). Sem eles, o VPL seria {fmt(rec.vpl - rec.vpvr)}. Acima de 25% gera atenção;
              acima de 50%, alerta crítico.
            </div>
          )}

          <div className={estilos.duas}>
            <table className="tabela">
              <caption className={estilos.legenda}>Sensibilidade · {rec.a}</caption>
              <thead>
                <tr>
                  <th scope="col">Cenário</th>
                  <th scope="col" className="direita">
                    VPL social
                  </th>
                </tr>
              </thead>
              <tbody>
                {sens.map((s) => (
                  <tr key={s.rotulo}>
                    <th scope="row" className={estilos.linhaRotulo}>
                      {s.rotulo}
                    </th>
                    <td className={`direita ${s.vpl != null && s.vpl < 0 ? estilos.negativo : ''}`}>{fmt(s.vpl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="tabela">
              <caption className={estilos.legenda}>Valores críticos · {rec.a} (zeram o VPL)</caption>
              <tbody>
                <tr>
                  <th scope="row" className={estilos.linhaRotulo}>
                    Queda dos benefícios
                  </th>
                  <td className="direita">{formatarPercentual(crit?.quedaBeneficios)}</td>
                </tr>
                <tr>
                  <th scope="row" className={estilos.linhaRotulo}>
                    Alta dos custos
                  </th>
                  <td className="direita">{formatarPercentual(crit?.altaCustos)}</td>
                </tr>
                <tr>
                  <th scope="row" className={estilos.linhaRotulo}>
                    Taxa de desconto (TIR)
                  </th>
                  <td className="direita">{formatarPercentual(crit?.taxaCritica)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <FluxoRecomendada R={R} />
        </>
      )}

      <section className={estilos.alertas} aria-labelledby="titulo-alertas">
        <header className={estilos.cabecaAlertas}>
          <h3 id="titulo-alertas" className="titulo-secao">
            Alertas da AvaliaRS
          </h3>
          <span className={estilos.ajuda}>
            {R.sem.cr} crítico(s) · {R.sem.at} de atenção · {R.sem.ju} justificado(s)
          </span>
          <span className={estilos.teto}>
            Teto sugerido para a nota Econômica: <strong>{teto}</strong> · {motivoTeto(R.alerts)}
          </span>
        </header>
        <ul className={estilos.listaAlertas}>
          {R.alerts.map((a) => (
            <ItemAlerta key={a.id} alerta={a} atualizar={atualizar} editavel={editavel} />
          ))}
        </ul>
      </section>
    </div>
  );
}

const CLASSE_STATUS: Record<string, string> = {
  OK: 'ok',
  INFO: 'info',
  'ATENÇÃO': 'atencao',
  'CRÍTICO': 'critico',
  JUSTIFICADO: 'justificado',
};

function ItemAlerta({ alerta: a, atualizar, editavel }: { alerta: Alerta; atualizar: Atualizar; editavel: boolean }) {
  const justificavel = a.raw === 'ATENÇÃO' || a.raw === 'CRÍTICO';
  return (
    <li className={estilos.alerta}>
      <span className={`${estilos.status} ${estilos[CLASSE_STATUS[a.st] ?? ''] ?? ''}`}>{a.st}</span>
      <div className={estilos.textoAlerta}>
        <strong>
          {a.id}. {a.txt}
        </strong>{' '}
        <span className={estilos.ajuda}>({a.mod})</span>
        {a.det && <p className={estilos.detalhe}>{a.det}</p>}
        {justificavel && (
          <div className={estilos.justificativa}>
            <label htmlFor={`just-alerta-${a.id}`} className="rotulo">
              Justificativa (tira o alerta da contagem do teto)
            </label>
            <input
              id={`just-alerta-${a.id}`}
              className="entrada"
              value={a.just}
              disabled={!editavel}
              onChange={(ev) =>
                atualizar((e) => {
                  if (ev.target.value.trim()) e.caso.justificativas[a.key] = ev.target.value;
                  else delete e.caso.justificativas[a.key];
                })
              }
            />
          </div>
        )}
      </div>
    </li>
  );
}

function FluxoRecomendada({ R }: { R: ResultadoMotor }) {
  const o = R.rec!;
  const custos = (i: number) => o.inv[i]! + o.rep[i]! + o.op[i]! + o.vra[i]!;
  return (
    <details className={estilos.fluxo}>
      <summary>Fluxo social da alternativa recomendada ({o.a}), ano a ano</summary>
      <div className={estilos.rolagem}>
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Ano</th>
              {R.cal.map((y) => (
                <th key={y} scope="col" className="direita">
                  {y}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Benefícios', (i: number) => o.ben[i]!],
                ['Valor residual dos benefícios', (i: number) => o.vrb[i]!],
                ['Custos (líquidos do valor residual)', custos],
                ['Carbono', (i: number) => o.carb[i]!],
                ['Fluxo líquido', (i: number) => o.net[i]!],
              ] as const
            ).map(([rotulo, f]) => (
              <tr key={rotulo}>
                <th scope="row" className={estilos.linhaRotulo}>
                  {rotulo}
                </th>
                {R.ns.map((i) => (
                  <td key={i} className="direita">
                    {formatarNumero(Math.round(f(i)), 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
