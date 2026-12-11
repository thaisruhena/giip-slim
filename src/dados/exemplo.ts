// "Carregar exemplo Protásio": cria um projeto de treinamento, marcado como teste retroativo,
// com os dados de referência do motor (docs/referencia/casos-teste.json) e o cálculo já salvo.

import casos from '../../docs/referencia/casos-teste.json';
import { calc, normalizarCaso } from '../motor/motor';
import { alertasDoNivel, resumirResultados } from '../motor/niveis';
import type { Caso, ParametrosMotor } from '../motor/tipos';
import { salvarAvaliacao } from './avaliacoes';
import { cliente, verificar } from './cliente';

export const NOME_EXEMPLO_PROTASIO = 'Exemplo Protásio Alves · laboratórios de EPT (treinamento)';

export async function criarExemploProtasio(par: ParametrosMotor): Promise<string> {
  const caso = normalizarCaso(structuredClone(casos.protasio) as unknown as Caso);
  const projeto = verificar(
    await cliente()
      .from('projetos')
      .insert({
        nome: NOME_EXEMPLO_PROTASIO,
        orgao: 'SEDUC',
        eixo: 'Educação',
        teste_retroativo: true,
        rascunho_perfil: {
          problema: { texto: String(caso.proj.problema ?? ''), indicador: '', valorBase: '', anoBase: '' },
        },
      })
      .select('id')
      .single(),
  ) as { id: string };

  const R = calc(structuredClone(caso), par);
  await salvarAvaliacao({
    projetoId: projeto.id,
    versaoId: null,
    entradas: { nivel: 'completo', caso },
    resultados: resumirResultados('completo', R),
    alertas: alertasDoNivel('completo', R),
    parametros: par,
  });
  return projeto.id;
}
