import { describe, expect, it } from 'vitest';
import { caminhoAnexo, nomeSeguro } from './anexos';

describe('caminho dos anexos', () => {
  it('nome sem acentos nem espaços', () => {
    expect(nomeSeguro('Licença Ambiental (versão final).pdf')).toBe('Licenca-Ambiental-versao-final-.pdf');
    expect(nomeSeguro('   ')).toBe('arquivo');
  });
  it('<projeto>/<versão ou geral>/<data>-<arquivo>', () => {
    const agora = new Date('2026-11-28T21:30:05Z');
    expect(caminhoAnexo('p1', null, 'a b.pdf', agora)).toBe('p1/geral/20261128213005-a-b.pdf');
    expect(caminhoAnexo('p1', 'v9', 'x.pdf', agora)).toBe('p1/v9/20261128213005-x.pdf');
  });
});
