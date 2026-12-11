import type { Caso } from '../../../motor/tipos';
import estilos from '../Avaliacao.module.css';
import { CampoNum, CampoTexto, CelulaNum, Secao, type Atualizar } from './editores';

/** Dados usados pelos 19 alertas: problema, árvore, populações, diagnóstico, riscos, emissões e ex post. */
export function EntradasContexto({ caso, atualizar, horizonte, altsAtivas }: { caso: Caso; atualizar: Atualizar; horizonte: number; altsAtivas: string[] }) {
  const causas = caso.proj.arvore.causas;
  const riscos = Object.entries(caso.riscos);
  return (
    <>
      <Secao titulo="Problema e árvore de causas" ajuda="Alertas M1.">
        <CampoTexto id="ctx-problema" rotulo="Problema central" linhas={3} valor={caso.proj.problema} aoMudar={(v) => atualizar((e) => void (e.caso.proj.problema = v))} />
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Causa (meio da base)</th>
              <th scope="col">Ação que resolve</th>
              <th scope="col">
                <span className="so-leitor">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {causas.map((c, i) => (
              <tr key={i}>
                <td>
                  <label htmlFor={`causa-${i}`} className="so-leitor">
                    Causa {i + 1}
                  </label>
                  <input id={`causa-${i}`} className="entrada" value={c.t} onChange={(ev) => atualizar((e) => void (e.caso.proj.arvore.causas[i]!.t = ev.target.value))} />
                </td>
                <td>
                  <label htmlFor={`acao-${i}`} className="so-leitor">
                    Ação da causa {i + 1}
                  </label>
                  <input id={`acao-${i}`} className="entrada" value={c.acao ?? ''} onChange={(ev) => atualizar((e) => void (e.caso.proj.arvore.causas[i]!.acao = ev.target.value))} />
                </td>
                <td>
                  <button type="button" className="botao-link" onClick={() => atualizar((e) => void e.caso.proj.arvore.causas.splice(i, 1))}>
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={estilos.acoes}>
          <button type="button" className="botao botao-pequeno" onClick={() => atualizar((e) => void e.caso.proj.arvore.causas.push({ t: '', acao: '', subs: [] }))}>
            Adicionar causa
          </button>
        </div>
      </Secao>

      <Secao titulo="Populações e diagnóstico" ajuda="Alertas M1 e M2.">
        <div className={estilos.grade}>
          <CampoNum id="pop-ref" rotulo="População de referência" casas={0} valor={caso.pop.ref} aoMudar={(v) => atualizar((e) => void (e.caso.pop.ref = v))} />
          <CampoNum id="pop-af" rotulo="População afetada" casas={0} valor={caso.pop.afetada} aoMudar={(v) => atualizar((e) => void (e.caso.pop.afetada = v))} />
          <CampoNum id="pop-obj" rotulo="População objetivo" casas={0} valor={caso.pop.objetivo} aoMudar={(v) => atualizar((e) => void (e.caso.pop.objetivo = v))} />
          <CampoNum id="d-usu" rotulo="Usuários na linha de base" casas={0} valor={caso.diag.usuarios_base} aoMudar={(v) => atualizar((e) => void (e.caso.diag.usuarios_base = v))} />
          <CampoNum id="d-ano" ano rotulo="Ano dos usuários" casas={0} valor={caso.diag.ano_usuarios} aoMudar={(v) => atualizar((e) => void (e.caso.diag.ano_usuarios = v))} />
          <CampoNum id="d-cre" rotulo="Crescimento da demanda a.a. (fração)" casas={4} valor={caso.diag.cresc} aoMudar={(v) => atualizar((e) => void (e.caso.diag.cresc = v))} />
          <CampoNum id="d-coef" rotulo="Coeficiente de uso (vazio = 1)" casas={4} valor={caso.diag.coef} aoMudar={(v) => atualizar((e) => void (e.caso.diag.coef = v))} />
          <CampoNum id="d-oferta" rotulo="Oferta na situação base otimizada" casas={0} valor={caso.diag.oferta_otim} aoMudar={(v) => atualizar((e) => void (e.caso.diag.oferta_otim = v))} />
          <CampoNum id="d-cap" rotulo="Capacidade do projeto" casas={0} valor={caso.diag.capacidade} aoMudar={(v) => atualizar((e) => void (e.caso.diag.capacidade = v))} />
        </div>
        <CampoTexto id="otim" rotulo="Situação base otimizada (o que se faria sem o projeto)" linhas={2} valor={caso.otimizacao} aoMudar={(v) => atualizar((e) => void (e.caso.otimizacao = v))} />
      </Secao>

      <Secao titulo="Riscos de desastre" ajuda="Alertas M6. Risco = exposição × vulnerabilidade × (1 − redução); acima do limite exige medida.">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Ameaça</th>
              <th scope="col" className="direita">
                Exposição (E)
              </th>
              <th scope="col" className="direita">
                Vulnerabilidade (V)
              </th>
              <th scope="col" className="direita">
                Redução (R, fração)
              </th>
              <th scope="col">Medida</th>
              <th scope="col">
                <span className="so-leitor">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {riscos.map(([nome, r], i) => (
              <tr key={i}>
                <td>
                  <label htmlFor={`r-nome-${i}`} className="so-leitor">
                    Ameaça {i + 1}
                  </label>
                  <input
                    id={`r-nome-${i}`}
                    className="entrada"
                    value={nome}
                    onChange={(ev) =>
                      atualizar((e) => {
                        const entradas = Object.entries(e.caso.riscos);
                        entradas[i] = [ev.target.value, entradas[i]![1]];
                        e.caso.riscos = Object.fromEntries(entradas);
                      })
                    }
                  />
                </td>
                {(['E', 'V', 'R'] as const).map((k) => (
                  <td key={k} className={estilos.colCurta}>
                    <CelulaNum id={`r-${k}-${i}`} rotulo={`${k} da ameaça ${i + 1}`} valor={r[k]} casas={k === 'R' ? 4 : 1} aoMudar={(v) => atualizar((e) => void (e.caso.riscos[nome]![k] = v))} />
                  </td>
                ))}
                <td>
                  <label htmlFor={`r-med-${i}`} className="so-leitor">
                    Medida da ameaça {i + 1}
                  </label>
                  <input id={`r-med-${i}`} className="entrada" value={r.medida ?? ''} onChange={(ev) => atualizar((e) => void (e.caso.riscos[nome]!.medida = ev.target.value))} />
                </td>
                <td>
                  <button type="button" className="botao-link" onClick={() => atualizar((e) => void delete e.caso.riscos[nome])}>
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={estilos.acoes}>
          <button
            type="button"
            className="botao botao-pequeno"
            onClick={() => atualizar((e) => void (e.caso.riscos[`Ameaça ${Object.keys(e.caso.riscos).length + 1}`] = { E: null, V: null, R: null, medida: '' }))}
          >
            Adicionar ameaça
          </button>
        </div>
      </Secao>

      <Secao titulo="Emissões de gases de efeito estufa" ajuda="tCO2e incrementais por ano; entram a preço social do carbono (Parâmetros)." aberta={false}>
        {altsAtivas.length === 0 ? (
          <p className={estilos.ajuda}>Dê nome a pelo menos uma alternativa.</p>
        ) : (
          <div className={estilos.rolagem}>
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Alt.</th>
                  {Array.from({ length: horizonte + 1 }, (_, n) => (
                    <th key={n} scope="col" className="direita">
                      Ano {n}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {altsAtivas.map((a) => (
                  <tr key={a}>
                    <th scope="row" className={estilos.linhaRotulo}>
                      {a}
                    </th>
                    {Array.from({ length: horizonte + 1 }, (_, n) => (
                      <td key={n} className={estilos.colEmissao}>
                        <CelulaNum
                          id={`em-${a}-${n}`}
                          rotulo={`Emissões ${a}, ano ${n}`}
                          valor={caso.emissoes[a]?.[String(n)] ?? null}
                          casas={1}
                          aoMudar={(v) => atualizar((e) => void ((e.caso.emissoes[a] ??= {})[String(n)] = v))}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>

      <Secao titulo="Indicadores para a avaliação ex post" ajuda="Alerta M9: pelo menos 2 com linha de base e meta.">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Indicador</th>
              <th scope="col">Tipo</th>
              <th scope="col">Linha de base</th>
              <th scope="col">Ano</th>
              <th scope="col">Meta</th>
              <th scope="col">Ano da meta</th>
              <th scope="col">Fonte</th>
              <th scope="col">
                <span className="so-leitor">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {caso.expost.map((x, i) => (
              <tr key={i}>
                {([0, 1, 3, 4, 5, 6, 7] as const).map((k) => (
                  <td key={k}>
                    <label htmlFor={`ex-${i}-${k}`} className="so-leitor">
                      Indicador {i + 1}, coluna {k + 1}
                    </label>
                    <input
                      id={`ex-${i}-${k}`}
                      className="entrada"
                      value={x[k] == null ? '' : String(x[k])}
                      onChange={(ev) =>
                        atualizar((e) => {
                          const linha = e.caso.expost[i]!;
                          const t = ev.target.value;
                          linha[k] = t === '' ? null : [3, 4, 5, 6].includes(k) && !isNaN(Number(t)) ? Number(t) : t;
                        })
                      }
                    />
                  </td>
                ))}
                <td>
                  <button type="button" className="botao-link" onClick={() => atualizar((e) => void e.caso.expost.splice(i, 1))}>
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={estilos.acoes}>
          <button
            type="button"
            className="botao botao-pequeno"
            onClick={() => atualizar((e) => void e.caso.expost.push(['', 'Resultado', '', null, null, null, null, '', '', '']))}
          >
            Adicionar indicador
          </button>
        </div>
      </Secao>
    </>
  );
}
