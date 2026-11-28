// Semáforo do parecer: calculado pelas notas, nunca escolhido.
// Mesma regra da coluna gerada pareceres.semaforo no banco.

export type Semaforo = 'verde' | 'amarelo' | 'vermelho';
export type Dimensao = 'estrategica' | 'economica' | 'financeira' | 'gerencial';
export type Nota = 0 | 1 | 2 | 3;
export type Notas = Record<Dimensao, Nota>;

export const DIMENSOES: Dimensao[] = ['estrategica', 'economica', 'financeira', 'gerencial'];

export const NOME_DIMENSAO: Record<Dimensao, string> = {
  estrategica: 'Estratégica',
  economica: 'Econômica',
  financeira: 'Financeira',
  gerencial: 'Gerencial',
};

export const NOME_SEMAFORO: Record<Semaforo, string> = {
  verde: 'Verde',
  amarelo: 'Amarelo',
  vermelho: 'Vermelho',
};

/** Vermelho se alguma nota = 0; amarelo se nenhuma 0 e ao menos uma = 1; verde se todas ≥ 2. */
export function calcularSemaforo(notas: Notas): Semaforo {
  const menor = Math.min(...DIMENSOES.map((d) => notas[d]));
  if (menor === 0) return 'vermelho';
  if (menor === 1) return 'amarelo';
  return 'verde';
}

/** O que o semáforo provoca no sistema (texto da especificação). */
export const CONSEQUENCIA_SEMAFORO: Record<Semaforo, string> = {
  verde: 'Libera o próximo status.',
  amarelo: 'Libera o próximo status e obriga a registrar condições.',
  vermelho: 'Vai para Em reformulação; sem recurso de estudo nem de obra.',
};
