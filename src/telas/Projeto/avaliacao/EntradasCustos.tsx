import type { Caso, ItemCusto } from '../../../motor/tipos';
import { ALTS, TIPOS_CUSTO } from '../../../motor/tipos';
import estilos from '../Avaliacao.module.css';
import { CelulaNum, CelulaNumOuEspecial, SelecaoCategoria, type Atualizar } from './editores';

/** Alternativas A1 a A4: nome, beneficiários e viabilidade. */
export function EntradasAlternativas({ caso, atualizar, comBiblioteca }: { caso: Caso; atualizar: Atualizar; comBiblioteca: boolean }) {
  return (
    <table className="tabela">
      <thead>
        <tr>
          <th scope="col">Alt.</th>
          <th scope="col">Nome (vazio = não usada)</th>
          <th scope="col">Descrição</th>
          <th scope="col" className="direita">
            Beneficiários
          </th>
          <th scope="col">Viável?</th>
        </tr>
      </thead>
      <tbody>
        {ALTS.map((a, i) => {
          const al = caso.alts[i] ?? {};
          return (
            <tr key={a}>
              <td>{a}</td>
              <td>
                <label htmlFor={`alt-nome-${i}`} className="so-leitor">
                  Nome da alternativa {a}
                </label>
                <input
                  id={`alt-nome-${i}`}
                  className="entrada"
                  value={al.nome ?? ''}
                  onChange={(ev) => atualizar((e) => void (e.caso.alts[i] = { ...e.caso.alts[i], nome: ev.target.value }))}
                />
              </td>
              <td>
                <label htmlFor={`alt-desc-${i}`} className="so-leitor">
                  Descrição da alternativa {a}
                </label>
                <input
                  id={`alt-desc-${i}`}
                  className="entrada"
                  value={al.desc ?? ''}
                  onChange={(ev) => atualizar((e) => void (e.caso.alts[i] = { ...e.caso.alts[i], desc: ev.target.value }))}
                />
              </td>
              <td className={estilos.colValor}>
                {comBiblioteca ? (
                  <CelulaNumOuEspecial
                    id={`alt-ben-${i}`}
                    rotulo={`Beneficiários ${a}`}
                    valor={al.benef ?? null}
                    especiais={[{ valor: 'edu' as const, rotulo: 'Biblioteca de educação' }]}
                    casas={0}
                    aoMudar={(v) => atualizar((e) => void (e.caso.alts[i] = { ...e.caso.alts[i], benef: v }))}
                  />
                ) : (
                  <CelulaNum
                    id={`alt-ben-${i}`}
                    rotulo={`Beneficiários ${a}`}
                    valor={typeof al.benef === 'number' ? al.benef : null}
                    casas={0}
                    aoMudar={(v) => atualizar((e) => void (e.caso.alts[i] = { ...e.caso.alts[i], benef: v }))}
                  />
                )}
              </td>
              <td className={estilos.colCurta}>
                <label htmlFor={`alt-viavel-${i}`} className="so-leitor">
                  Alternativa {a} viável
                </label>
                <select
                  id={`alt-viavel-${i}`}
                  className="entrada"
                  value={al.viavel === 'Não' ? 'Não' : 'Sim'}
                  onChange={(ev) => atualizar((e) => void (e.caso.alts[i] = { ...e.caso.alts[i], viavel: ev.target.value }))}
                >
                  <option>Sim</option>
                  <option>Não</option>
                </select>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const itemVazio = (): ItemCusto => ({ alt: 'A1', item: '', tipo: 'Investimento', cat: '', valor: null, ini: null, fim: null });

/** Itens de custo por alternativa, tipo, categoria e período (valores a preços de mercado, reais do ano base). */
export function EntradasCustos({ caso, categorias, atualizar }: { caso: Caso; categorias: string[]; atualizar: Atualizar }) {
  const mudar = (i: number, campo: keyof ItemCusto, v: unknown) =>
    atualizar((e) => {
      (e.caso.custos[i] as unknown as Record<string, unknown>)[campo] = v;
    });
  return (
    <div className={estilos.rolagem}>
      <table className={`tabela ${estilos.tabelaCustos}`}>
        <thead>
          <tr>
            <th scope="col">Alt.</th>
            <th scope="col">Item</th>
            <th scope="col">Tipo</th>
            <th scope="col">Categoria (fator de conversão)</th>
            <th scope="col" className="direita">
              Valor por ano (R$)
            </th>
            <th scope="col">De (ano)</th>
            <th scope="col">Até (ano)</th>
            <th scope="col" className="direita">
              FC próprio
            </th>
            <th scope="col">
              <span className="so-leitor">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {caso.custos.map((it, i) => (
            <tr key={i}>
              <td className={estilos.colAlt}>
                <label htmlFor={`c-alt-${i}`} className="so-leitor">
                  Alternativa do item {i + 1}
                </label>
                <select id={`c-alt-${i}`} className="entrada" value={it.alt} onChange={(ev) => mudar(i, 'alt', ev.target.value)}>
                  {ALTS.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </td>
              <td className={estilos.colNome}>
                <label htmlFor={`c-item-${i}`} className="so-leitor">
                  Descrição do item {i + 1}
                </label>
                <input id={`c-item-${i}`} className="entrada" value={it.item ?? ''} onChange={(ev) => mudar(i, 'item', ev.target.value)} />
              </td>
              <td className={estilos.colTipo}>
                <label htmlFor={`c-tipo-${i}`} className="so-leitor">
                  Tipo do item {i + 1}
                </label>
                <select id={`c-tipo-${i}`} className="entrada" value={it.tipo} onChange={(ev) => mudar(i, 'tipo', ev.target.value)}>
                  {TIPOS_CUSTO.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </td>
              <td className={estilos.colCategoria}>
                <SelecaoCategoria
                  id={`c-cat-${i}`}
                  rotulo={`Categoria do item ${i + 1}`}
                  valor={it.cat}
                  categorias={categorias}
                  aoMudar={(v) => mudar(i, 'cat', v)}
                />
              </td>
              <td className={estilos.colValor}>
                <CelulaNum id={`c-val-${i}`} rotulo={`Valor do item ${i + 1}`} valor={it.valor} aoMudar={(v) => mudar(i, 'valor', v)} />
              </td>
              <td className={estilos.colAno}>
                <CelulaNum id={`c-ini-${i}`} ano rotulo={`Ano inicial do item ${i + 1}`} valor={it.ini} aoMudar={(v) => mudar(i, 'ini', v)} casas={0} />
              </td>
              <td className={estilos.colAno}>
                <CelulaNum id={`c-fim-${i}`} ano rotulo={`Ano final do item ${i + 1}`} valor={it.fim} aoMudar={(v) => mudar(i, 'fim', v)} casas={0} />
              </td>
              <td className={estilos.colCurta}>
                <CelulaNum
                  id={`c-fc-${i}`}
                  rotulo={`Fator de conversão próprio do item ${i + 1}`}
                  valor={typeof it.fc === 'number' ? it.fc : null}
                  aoMudar={(v) => mudar(i, 'fc', v)}
                  casas={5}
                />
              </td>
              <td>
                <button type="button" className="botao-link" onClick={() => atualizar((e) => void e.caso.custos.splice(i, 1))}>
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={estilos.acoes}>
        <button type="button" className="botao botao-pequeno" onClick={() => atualizar((e) => void e.caso.custos.push(itemVazio()))}>
          Adicionar item de custo
        </button>
        <span className={estilos.ajuda}>
          "Até" vazio = só no ano inicial. FC próprio vazio = usa o fator da categoria. Receita entra só no fluxo privado.
        </span>
      </div>
    </div>
  );
}
