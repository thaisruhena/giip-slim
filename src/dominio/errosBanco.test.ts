import { describe, expect, it } from 'vitest';
import { traduzirErroBanco } from './errosBanco';

describe('traduzirErroBanco', () => {
  it('mensagens das funções do banco passam direto', () => {
    expect(traduzirErroBanco({ code: 'P0001', message: 'Informe o motivo.' })).toBe('Informe o motivo.');
    expect(
      traduzirErroBanco({ code: 'P0001', message: 'Há condições do amarelo em aberto: cumpra-as antes de seguir.' }),
    ).toMatch(/condições do amarelo/);
  });

  it('restrição de evidência', () => {
    expect(
      traduzirErroBanco({
        code: '23514',
        message: 'new row for relation "condicoes" violates check constraint "condicao_cumprida_exige_evidencia"',
      }),
    ).toBe('Para marcar a condição como cumprida, descreva a evidência.');
  });

  it('RLS', () => {
    expect(traduzirErroBanco({ code: '42501', message: 'new row violates row-level security policy' })).toMatch(/Sem permissão/);
  });

  it('função ausente pede para rodar a migração', () => {
    expect(traduzirErroBanco({ code: 'PGRST202', message: 'Could not find the function public.enviar_ficha_perfil' })).toMatch(
      /002_portao1\.sql/,
    );
  });

  it('rede', () => {
    expect(traduzirErroBanco(new Error('TypeError: Failed to fetch'))).toMatch(/Sem conexão/);
  });

  it('desconhecido', () => {
    expect(traduzirErroBanco({ code: 'XX000', message: 'internal' })).toMatch(/Não foi possível concluir/);
    expect(traduzirErroBanco(null)).toMatch(/Não foi possível concluir/);
  });
});
