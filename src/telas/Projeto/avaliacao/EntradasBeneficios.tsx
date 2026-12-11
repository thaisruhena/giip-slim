import type { BibliotecaEducacao, BibliotecaRodovia, Caso, LinhaBeneficio } from '../../../motor/tipos';
import { ALTS, FONTES_QUANTIDADE } from '../../../motor/tipos';
import estilos from '../Avaliacao.module.css';
import { CampoNum, CelulaNum, CelulaNumOuEspecial, Secao, type Atualizar } from './editores';

const linhaVazia = (): LinhaBeneficio => ({
  alt: 'Todas', nome: '', src: 'manual', q0: null, g: null, ano_ini: null, ano_fim: null, unit: null, alfa: null, ajuste: null, qtyvr: null, qual: 'Média',
});

/** Linhas de benefício: quantidade × valor unitário × atribuição (α) × ajuste. */
export function EntradasBeneficios({ caso, atualizar }: { caso: Caso; atualizar: Atualizar }) {
  const mudar = (i: number, campo: keyof LinhaBeneficio, v: unknown) =>
    atualizar((e) => {
      (e.caso.beneficios[i] as unknown as Record<string, unknown>)[campo] = v;
    });
  return (
    <div className={estilos.rolagem}>
      <table className={`tabela ${estilos.tabelaLarga}`}>
        <thead>
          <tr>
            <th scope="col">Alt.</th>
            <th scope="col">Benefício</th>
            <th scope="col">Quantidade</th>
            <th scope="col" className="direita">
              Qtd. ano inicial
            </th>
            <th scope="col" className="direita">
              Crescimento a.a.
            </th>
            <th scope="col">De / até (ano)</th>
            <th scope="col">Valor unitário (R$)</th>
            <th scope="col">Atribuição α</th>
            <th scope="col">Ajuste</th>
            <th scope="col">Qtd. residual</th>
            <th scope="col">Evidência</th>
            <th scope="col">
              <span className="so-leitor">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {caso.beneficios.map((b, i) => {
            const manual = (b.src ?? 'manual') === 'manual';
            return (
              <tr key={i}>
                <td className={estilos.colAlt}>
                  <label htmlFor={`b-alt-${i}`} className="so-leitor">
                    Alternativa do benefício {i + 1}
                  </label>
                  <select id={`b-alt-${i}`} className="entrada" value={b.alt} onChange={(ev) => mudar(i, 'alt', ev.target.value)}>
                    <option>Todas</option>
                    {ALTS.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </td>
                <td className={estilos.colNome}>
                  <label htmlFor={`b-nome-${i}`} className="so-leitor">
                    Nome do benefício {i + 1}
                  </label>
                  <input id={`b-nome-${i}`} className="entrada" value={b.nome ?? ''} onChange={(ev) => mudar(i, 'nome', ev.target.value)} />
                </td>
                <td className={estilos.colCategoria}>
                  <label htmlFor={`b-src-${i}`} className="so-leitor">
                    Origem da quantidade do benefício {i + 1}
                  </label>
                  <select id={`b-src-${i}`} className="entrada" value={b.src ?? 'manual'} onChange={(ev) => mudar(i, 'src', ev.target.value)}>
                    {Object.entries(FONTES_QUANTIDADE).map(([v, r]) => (
                      <option key={v} value={v}>
                        {r}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={estilos.colValor}>
                  {manual ? <CelulaNum id={`b-q0-${i}`} rotulo={`Quantidade inicial ${i + 1}`} valor={b.q0} aoMudar={(v) => mudar(i, 'q0', v)} /> : '—'}
                </td>
                <td className={estilos.colCurta}>
                  {manual ? <CelulaNum id={`b-g-${i}`} rotulo={`Crescimento ${i + 1} (fração)`} valor={b.g} aoMudar={(v) => mudar(i, 'g', v)} casas={4} /> : '—'}
                </td>
                <td className={estilos.colPeriodo}>
                  {manual ? (
                    <div className={estilos.par}>
                      <CelulaNum id={`b-ini-${i}`} ano rotulo={`Ano inicial ${i + 1}`} valor={b.ano_ini} aoMudar={(v) => mudar(i, 'ano_ini', v)} casas={0} />
                      <CelulaNum id={`b-fim-${i}`} ano rotulo={`Ano final ${i + 1}`} valor={b.ano_fim} aoMudar={(v) => mudar(i, 'ano_fim', v)} casas={0} />
                    </div>
                  ) : (
                    '—'
                  )}
                </td>
                <td className={estilos.colEspecial}>
                  <CelulaNumOuEspecial
                    id={`b-unit-${i}`}
                    rotulo={`Valor unitário ${i + 1}`}
                    valor={b.unit ?? null}
                    especiais={[{ valor: 'edu' as const, rotulo: 'Educação' }]}
                    aoMudar={(v) => mudar(i, 'unit', v)}
                  />
                </td>
                <td className={estilos.colEspecial}>
                  <CelulaNumOuEspecial
                    id={`b-alfa-${i}`}
                    rotulo={`Atribuição ${i + 1}`}
                    valor={b.alfa ?? null}
                    especiais={[{ valor: 'edu' as const, rotulo: 'Educação' }]}
                    aoMudar={(v) => mudar(i, 'alfa', v)}
                  />
                </td>
                <td className={estilos.colEspecial}>
                  <CelulaNumOuEspecial
                    id={`b-aj-${i}`}
                    rotulo={`Ajuste ${i + 1}`}
                    valor={b.ajuste ?? null}
                    especiais={[
                      { valor: 'FCP' as const, rotulo: 'FC padrão' },
                      { valor: 'edu' as const, rotulo: 'Educação' },
                    ]}
                    aoMudar={(v) => mudar(i, 'ajuste', v)}
                  />
                </td>
                <td className={estilos.colEspecial}>
                  <CelulaNumOuEspecial
                    id={`b-vr-${i}`}
                    rotulo={`Quantidade residual ${i + 1}`}
                    valor={b.qtyvr ?? null}
                    especiais={[{ valor: 'edu' as const, rotulo: 'Educação' }]}
                    aoMudar={(v) => mudar(i, 'qtyvr', v)}
                  />
                </td>
                <td className={estilos.colCurta}>
                  <label htmlFor={`b-qual-${i}`} className="so-leitor">
                    Qualidade da evidência {i + 1}
                  </label>
                  <select id={`b-qual-${i}`} className="entrada" value={b.qual ?? 'Média'} onChange={(ev) => mudar(i, 'qual', ev.target.value)}>
                    <option>Alta</option>
                    <option>Média</option>
                    <option>Baixa</option>
                  </select>
                </td>
                <td>
                  <button type="button" className="botao-link" onClick={() => atualizar((e) => void e.caso.beneficios.splice(i, 1))}>
                    Remover
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className={estilos.acoes}>
        <button type="button" className="botao botao-pequeno" onClick={() => atualizar((e) => void e.caso.beneficios.push(linhaVazia()))}>
          Adicionar benefício
        </button>
        <span className={estilos.ajuda}>
          Valor do benefício = quantidade × valor unitário × α × ajuste. Vazio em α e ajuste = 1. "Qtd. residual" gera o valor
          residual dos benefícios após o horizonte.
        </span>
      </div>
    </div>
  );
}

type CampoBib = [string, string, number?];

const CAMPOS_EDU: CampoBib[] = [
  ['mat0', 'Matrícula no ano de referência', 0], ['ano_mat', 'Ano da matrícula', 0], ['g', 'Crescimento da matrícula a.a. (fração)', 4],
  ['coef', 'Coeficiente de uso simultâneo', 4], ['sem', 'Postos sem projeto', 0], ['com', 'Postos com projeto', 0],
  ['ini', 'Ano de início do efeito', 0], ['concl', 'Taxa de conclusão (fração)', 4], ['dur', 'Duração do curso (anos)', 0],
  ['conc1', 'Ano dos primeiros concluintes', 0], ['dben', 'Duração do benefício (anos)', 0], ['p0', 'Prob. de emprego sem curso (fração)', 4],
  ['e1', 'Prob. de emprego com curso, ano 1', 4], ['e2', 'Ano 2', 4], ['e3', 'Ano 3', 4], ['e4', 'Ano 4', 4], ['e5', 'Ano 5', 4],
  ['w0', 'Salário sem curso (em salários mínimos)', 4], ['r1', 'Salário com curso, ano 1 (SM)', 4], ['r2', 'Ano 2', 4], ['r3', 'Ano 3', 4],
  ['r4', 'Ano 4', 4], ['r5', 'Ano 5', 4], ['sal_ano', 'Salários por ano (com 13º e férias)', 2], ['alfa', 'Atribuição ao projeto α (fração)', 4],
];

const CAMPOS_ROD: CampoBib[] = [
  ['ext', 'Extensão (km)', 2], ['ano_cont', 'Ano da contagem', 0], ['ini', 'Ano de início do efeito', 0], ['g', 'Crescimento do tráfego a.a.', 4],
  ['ind', 'Efeitos indiretos (fração do custo operacional)', 4], ['v0', 'Velocidade sem projeto (km/h)', 1], ['vt', 'Valor do tempo (R$/h)', 2],
  ['ac0', 'Acidentes por milhão veíc.-km, sem projeto', 4], ['ac1', 'Com projeto', 4], ['cac', 'Custo por acidente (R$)', 0],
  ['cons0', 'Conservação evitada (R$/km/ano)', 0],
];
const VEICULOS = ['leves', 'ônibus', 'caminhões'];
const ANOS = new Set(['ano_mat', 'ini', 'conc1', 'ano_cont']);

/** Bibliotecas setoriais: educação profissional e rodovias (em teste). */
export function Bibliotecas({ caso, atualizar }: { caso: Caso; atualizar: Atualizar }) {
  const usaEdu = caso.beneficios.some((b) => String(b.src).startsWith('edu')) || caso.alts.some((a) => a.benef === 'edu');
  const usaRod = caso.beneficios.some((b) => String(b.src).startsWith('rod'));
  const mudarEdu = (k: string, v: number | null) => atualizar((e) => void ((e.caso.edu as BibliotecaEducacao)[k] = v));
  const mudarRod = (k: string, v: number | null) => atualizar((e) => void ((e.caso.rod as BibliotecaRodovia)[k] = v));
  const mudarRodVetor = (k: 'tmda' | 'voc0' | 'voc1' | 'oc' | 'v1', j: number, v: number | null) =>
    atualizar((e) => void (e.caso.rod[k][j] = v));
  return (
    <>
      <Secao titulo="Biblioteca setorial · educação profissional" ajuda="Usada pelos benefícios com origem 'Educação'." aberta={usaEdu}>
        <div className={estilos.grade}>
          {CAMPOS_EDU.map(([k, r, casas]) => (
            <CampoNum key={k} id={`edu-${k}`} rotulo={r} valor={caso.edu[k] as number | null} casas={casas ?? 2} ano={ANOS.has(k)} aoMudar={(v) => mudarEdu(k, v)} />
          ))}
        </div>
      </Secao>
      <Secao titulo="Biblioteca setorial · rodovias (em teste)" ajuda="Usada pelos benefícios com origem 'Rodovia'." aberta={usaRod}>
        <div className={estilos.grade}>
          {CAMPOS_ROD.map(([k, r, casas]) => (
            <CampoNum key={k} id={`rod-${k}`} rotulo={r} valor={caso.rod[k] as number | null} casas={casas ?? 2} ano={ANOS.has(k)} aoMudar={(v) => mudarRod(k, v)} />
          ))}
        </div>
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Por tipo de veículo</th>
              {VEICULOS.map((v) => (
                <th key={v} scope="col" className="direita">
                  {v}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['tmda', 'Tráfego médio diário (veículos/dia)', 0],
                ['voc0', 'Custo operacional sem projeto (R$/km)', 2],
                ['voc1', 'Custo operacional com projeto (R$/km)', 2],
                ['oc', 'Ocupação média (pessoas/veículo)', 2],
              ] as const
            ).map(([k, r, casas]) => (
              <tr key={k}>
                <th scope="row" className={estilos.linhaRotulo}>
                  {r}
                </th>
                {[0, 1, 2].map((j) => (
                  <td key={j} className={estilos.colValor}>
                    <CelulaNum id={`rod-${k}-${j}`} rotulo={`${r}, ${VEICULOS[j]}`} valor={caso.rod[k][j]} casas={casas} aoMudar={(v) => mudarRodVetor(k, j, v)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className={estilos.grade}>
          {[0, 1, 2, 3].map((j) => (
            <CampoNum
              key={j}
              id={`rod-v1-${j}`}
              rotulo={`Velocidade com projeto, cenário ${j + 1} (km/h)`}
              valor={caso.rod.v1[j]}
              casas={1}
              aoMudar={(v) => mudarRodVetor('v1', j, v)}
            />
          ))}
        </div>
      </Secao>
    </>
  );
}
