-- =====================================================================
-- Plataforma GIIP Slim · migração 006 · importação do teste retroativo (Etapa 4)
-- Como usar: Supabase > SQL Editor > New query > colar tudo > Run. Rodar uma vez.
--
-- Cria a função que importa uma lista de projetos de uma vez só (ou entram todos, ou nenhum).
-- Cada projeto entra com:
--   status Em análise · Portão 1, marca de teste retroativo (fora da carteira real),
--   a ficha numa versão 'perfil' nº 1 (campos vazios continuam vazios) e os eventos do histórico.
-- Não altera tabelas.
-- =====================================================================

create or replace function public.importar_projetos_retroativos(p_lista jsonb)
returns int
language plpgsql as $$
declare
  item jsonb;
  ident jsonb;
  novo_id uuid;
  qtd int := 0;
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  if p_lista is null or jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) = 0 then
    raise exception 'Nenhum projeto para importar.';
  end if;
  if jsonb_array_length(p_lista) > 500 then
    raise exception 'Importe no máximo 500 projetos por vez.';
  end if;

  for item in select * from jsonb_array_elements(p_lista)
  loop
    ident := item -> 'identificacao';
    if coalesce(length(trim(ident ->> 'nome')), 0) = 0 or coalesce(length(trim(ident ->> 'orgao')), 0) = 0 then
      raise exception 'Linha % sem nome ou órgão.', qtd + 1;
    end if;

    -- O gatilho projetos_antes calcula o porte; projetos_depois grava o evento
    -- "Importado para o teste retroativo".
    insert into public.projetos (
      nome, orgao, eixo, regioes_funcionais, municipios, origem_recurso, codigo_origem,
      valor_estimado, custeio_anual_estimado, potencial_ppp,
      status, teste_retroativo, rascunho_perfil)
    values (
      trim(ident ->> 'nome'),
      ident ->> 'orgao',
      nullif(trim(coalesce(ident ->> 'eixo', '')), ''),
      coalesce(array(select jsonb_array_elements_text(coalesce(ident -> 'regioesFuncionais', '[]'::jsonb))), '{}'),
      coalesce(array(select jsonb_array_elements_text(coalesce(ident -> 'municipios', '[]'::jsonb))), '{}'),
      coalesce(array(select jsonb_array_elements_text(coalesce(ident -> 'origemRecurso', '[]'::jsonb))), '{}'),
      nullif(trim(coalesce(ident ->> 'codigoOrigem', '')), ''),
      (item ->> 'valorEstimado')::numeric,
      (item ->> 'custeioAnual')::numeric,
      (item ->> 'potencialPpp')::boolean,
      'analise_p1', true, coalesce(item -> 'campos', '{}'::jsonb))
    returning id into novo_id;

    insert into public.versoes (projeto_id, fase, numero, conteudo)
      values (novo_id, 'perfil', 1, jsonb_build_object('identificacao', ident, 'campos', item -> 'campos'));

    insert into public.eventos (projeto_id, tipo, de, para, motivo)
      values (novo_id, 'versao', null, 'perfil v1', 'Ficha-perfil importada da planilha do teste retroativo (versão 1)');

    qtd := qtd + 1;
  end loop;
  return qtd;
end $$;

-- Permissões (função nova precisa do próprio grant; ver 003_permissoes.sql)
revoke all on function public.importar_projetos_retroativos(jsonb) from public;
grant execute on function public.importar_projetos_retroativos(jsonb) to authenticated;
