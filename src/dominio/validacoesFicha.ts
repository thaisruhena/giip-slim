// Validações dos 12 campos da ficha-perfil (coluna "Validação" da especificação).
// A ficha pode ser salva incompleta; para enviar ao Portão 1, nenhum campo pode ter pendência.

import { ITENS_ESTUDOS, NOMES_CAMPOS, type FichaPerfil, type IdentificacaoProjeto } from './fichaPerfil';

export interface Pendencia {
  /** 0 = identificação; 1 a 12 = campos da ficha. */
  campo: number;
  mensagem: string;
}

const preenchido = (s: string | null | undefined) => (s ?? '').trim().length > 0;
const anoValido = (s: string) => /^\d{4}$/.test(s.trim()) && Number(s) >= 1900 && Number(s) <= 2100;

/** Remove acentos e caixa para comparar começos de frase. */
function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export const MINIMO_CARACTERES_PROBLEMA = 50;

/**
 * Alerta (não bloqueia) quando o problema começa com "falta de" ou "construção de":
 * o problema deve descrever a situação da população, não a falta da obra.
 */
export function alertaProblema(texto: string): string | null {
  const t = normalizar(texto);
  if (t.startsWith('falta de') || t.startsWith('construcao de')) {
    return 'O problema parece descrito como a falta da obra. Descreva a situação que afeta a população (com números), não a solução.';
  }
  return null;
}

export function pendenciasIdentificacao(id: IdentificacaoProjeto): Pendencia[] {
  const p: Pendencia[] = [];
  if (!preenchido(id.nome)) p.push({ campo: 0, mensagem: 'Informe o nome do projeto.' });
  if (!preenchido(id.orgao)) p.push({ campo: 0, mensagem: 'Escolha o órgão proponente.' });
  return p;
}

export function pendenciasFicha(f: FichaPerfil): Pendencia[] {
  const p: Pendencia[] = [];
  const add = (campo: number, mensagem: string) => p.push({ campo, mensagem });

  // 1. Problema e linha de base
  const tamanho = f.problema.texto.trim().length;
  if (tamanho < MINIMO_CARACTERES_PROBLEMA) {
    add(1, `Descreva o problema com pelo menos ${MINIMO_CARACTERES_PROBLEMA} caracteres (agora: ${tamanho}).`);
  }
  if (preenchido(f.problema.anoBase) && !anoValido(f.problema.anoBase)) {
    add(1, 'O ano da linha de base deve ter 4 dígitos (ex.: 2025).');
  }

  // 2. Público atendido
  if (!preenchido(f.publico.descricao)) add(2, 'Descreva o público atendido.');
  if (f.publico.quantidade === null || f.publico.quantidade <= 0) add(2, 'Informe a quantidade do público (maior que zero).');

  // 3. Programa do PPA (texto livre até haver formato definido)
  if (!preenchido(f.ppa.programaCodigo) && !preenchido(f.ppa.programaNome)) {
    add(3, 'Informe o programa do PPA (código ou nome).');
  }

  // 4. Objetivo e indicador de resultado
  if (!preenchido(f.objetivo.texto)) add(4, 'Descreva o objetivo.');
  if (!preenchido(f.objetivo.meta)) add(4, 'Informe a meta do indicador de resultado.');
  if (!preenchido(f.objetivo.anoMeta)) add(4, 'Informe o ano da meta.');
  else if (!anoValido(f.objetivo.anoMeta)) add(4, 'O ano da meta deve ter 4 dígitos (ex.: 2028).');

  // 5. Potencial de PPP
  if (f.ppp.potencial === null) add(5, 'Indique se há potencial de PPP (sim ou não).');

  // 6. Alternativas consideradas
  const alternativas = f.alternativas.filter((a) => preenchido(a.nome));
  if (alternativas.length < 3) add(6, `Liste pelo menos 3 alternativas com nome (agora: ${alternativas.length}).`);
  if (!alternativas.some((a) => a.tipo === 'nao_fazer' || a.tipo === 'fazer_menos')) {
    add(6, 'Uma das alternativas precisa ser "não fazer" ou "fazer menos".');
  }

  // 7. Alternativa preferida
  if (!f.preferida.id || !alternativas.some((a) => a.id === f.preferida.id)) {
    add(7, 'Escolha a alternativa preferida entre as do campo 6.');
  }

  // 8. Custo estimado de investimento (define o porte)
  if (f.custo.valor === null || f.custo.valor <= 0) add(8, 'Informe o custo estimado de investimento (maior que zero).');

  // 9. Fonte provável
  if (f.fontes.lista.length === 0) add(9, 'Escolha pelo menos uma fonte provável.');

  // 10. Custeio anual
  if (f.custeio.valorAnual === null) add(10, 'Informe o custeio anual estimado (pode ser zero, com justificativa).');
  else if (f.custeio.valorAnual < 0) add(10, 'O custeio anual não pode ser negativo.');
  else if (f.custeio.valorAnual === 0 && !preenchido(f.custeio.justificativaZero)) {
    add(10, 'Custeio zero exige justificativa.');
  }

  // 11. Responsável
  if (!preenchido(f.responsavel.nome)) add(11, 'Informe o nome do responsável.');
  if (!preenchido(f.responsavel.contato)) add(11, 'Informe o contato do responsável.');

  // 12. Estudos e licenças
  const semSituacao = ITENS_ESTUDOS.filter((item) => f.estudos.itens[item] === null);
  if (semSituacao.length > 0) add(12, `Marque a situação de todos os itens (faltam ${semSituacao.length}).`);

  return p;
}

/** Quantos dos 12 campos ainda têm pendência. */
export function camposFaltando(pendencias: Pendencia[]): number[] {
  return [...new Set(pendencias.filter((p) => p.campo > 0).map((p) => p.campo))].sort((a, b) => a - b);
}

export function resumoPendencias(pendencias: Pendencia[]): string {
  const faltam = camposFaltando(pendencias);
  const temIdentificacao = pendencias.some((p) => p.campo === 0);
  if (faltam.length === 0 && !temIdentificacao) return 'Ficha completa: pronta para enviar ao Portão 1.';
  const partes: string[] = [];
  if (faltam.length > 0) partes.push(`${faltam.length === 1 ? 'Falta 1 campo' : `Faltam ${faltam.length} campos`} de 12`);
  if (temIdentificacao) partes.push('a identificação está incompleta');
  return `${partes.join(' e ')}.`;
}

export { NOMES_CAMPOS };
