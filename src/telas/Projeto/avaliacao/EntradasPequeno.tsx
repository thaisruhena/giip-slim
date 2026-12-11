import type { AlternativaSimples } from '../../../motor/niveis';
import { ALTS } from '../../../motor/tipos';
import estilos from '../Avaliacao.module.css';
import { CelulaNum, SelecaoCategoria, type Atualizar } from './editores';

/** Nível pequeno: por alternativa, investimento, custeio anual e beneficiários. */
export function EntradasPequeno({
  simples,
  categorias,
  atualizar,
}: {
  simples: AlternativaSimples[];
  categorias: string[];
  atualizar: Atualizar;
}) {
  const mudar = (i: number, campo: keyof AlternativaSimples, v: unknown) =>
    atualizar((e) => {
      e.simples ??= [];
      while (e.simples.length < 4) {
        e.simples.push({ nome: '', investimento: null, catInvestimento: '', custeioAnual: null, catCusteio: '', beneficiarios: null });
      }
      (e.simples[i] as unknown as Record<string, unknown>)[campo] = v;
    });

  return (
    <div className={estilos.rolagem}>
      <table className="tabela">
        <thead>
          <tr>
            <th scope="col">Alt.</th>
            <th scope="col">Nome</th>
            <th scope="col" className="direita">
              Investimento (R$)
            </th>
            <th scope="col">Categoria do investimento</th>
            <th scope="col" className="direita">
              Custeio anual (R$)
            </th>
            <th scope="col">Categoria do custeio</th>
            <th scope="col" className="direita">
              Beneficiários
            </th>
          </tr>
        </thead>
        <tbody>
          {ALTS.map((a, i) => {
            const s = simples[i];
            return (
              <tr key={a}>
                <td>{a}</td>
                <td>
                  <label htmlFor={`ps-nome-${i}`} className="so-leitor">
                    Nome da alternativa {a}
                  </label>
                  <input id={`ps-nome-${i}`} className="entrada" value={s?.nome ?? ''} onChange={(ev) => mudar(i, 'nome', ev.target.value)} />
                </td>
                <td className={estilos.colValor}>
                  <CelulaNum id={`ps-inv-${i}`} rotulo={`Investimento ${a}`} valor={s?.investimento} aoMudar={(v) => mudar(i, 'investimento', v)} />
                </td>
                <td className={estilos.colCategoria}>
                  <SelecaoCategoria
                    id={`ps-cinv-${i}`}
                    rotulo={`Categoria do investimento ${a}`}
                    valor={s?.catInvestimento}
                    categorias={categorias}
                    aoMudar={(v) => mudar(i, 'catInvestimento', v)}
                  />
                </td>
                <td className={estilos.colValor}>
                  <CelulaNum id={`ps-cus-${i}`} rotulo={`Custeio anual ${a}`} valor={s?.custeioAnual} aoMudar={(v) => mudar(i, 'custeioAnual', v)} />
                </td>
                <td className={estilos.colCategoria}>
                  <SelecaoCategoria
                    id={`ps-ccus-${i}`}
                    rotulo={`Categoria do custeio ${a}`}
                    valor={s?.catCusteio}
                    categorias={categorias}
                    aoMudar={(v) => mudar(i, 'catCusteio', v)}
                  />
                </td>
                <td className={estilos.colCurta}>
                  <CelulaNum id={`ps-ben-${i}`} rotulo={`Beneficiários ${a}`} valor={s?.beneficiarios} aoMudar={(v) => mudar(i, 'beneficiarios', v)} casas={0} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={estilos.ajuda}>
        O investimento entra no ano base; o custeio, em todos os anos seguintes do horizonte. Os valores são convertidos a preços
        sociais pelo fator da categoria (Parâmetros).
      </p>
    </div>
  );
}
