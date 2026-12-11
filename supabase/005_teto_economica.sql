-- =====================================================================
-- Plataforma GIIP Slim · migração 005 · teto da nota Econômica (Etapa 3)
-- Como usar: Supabase > SQL Editor > New query > colar tudo > Run. Rodar uma vez.
--
-- As funções de registrar parecer passam a receber o teto sugerido pelo motor e a
-- justificativa de nota acima do teto. As colunas já existem em pareceres desde o
-- schema.sql, e o banco já exige a justificativa (restrição nota_acima_do_teto_exige_justificativa).
-- Os dois parâmetros novos são opcionais: chamadas antigas continuam funcionando.
-- Não altera tabelas.
-- =====================================================================

-- Troca a assinatura: remove as versões antigas antes de criar as novas.
drop function if exists public.registrar_parecer_portao1(uuid, jsonb, jsonb, numeric, jsonb, jsonb);
drop function if exists public.registrar_parecer_portao2(uuid, public.tipo_parecer_t, jsonb, jsonb, numeric, jsonb, jsonb);

-- ---------- Portão 1 (mesma regra do 002, com o teto) ----------
create or replace function public.registrar_parecer_portao1(
  p_projeto         uuid,
  p_notas           jsonb,   -- {"estrategica":0..3, "economica":..., "financeira":..., "gerencial":...}
  p_justificativas  jsonb,   -- {"estrategica":"...", ...}
  p_nota_ponderada  numeric, -- calculada pela aplicação com os pesos vigentes
  p_pesos           jsonb,   -- pesos usados no cálculo
  p_condicoes       jsonb default '[]'::jsonb,
  p_teto            smallint default null,  -- teto sugerido pelo motor para a nota Econômica (1, 2 ou 3)
  p_just_acima_teto text default null       -- obrigatória se a nota Econômica passar do teto
) returns uuid
language plpgsql as $$
declare
  p public.projetos%rowtype;
  v public.versoes%rowtype;
  novo public.pareceres%rowtype;
  c record;
  qtd int := coalesce(jsonb_array_length(p_condicoes), 0);
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  select * into p from public.projetos where id = p_projeto for update;
  if not found then raise exception 'Projeto não encontrado.'; end if;
  if p.status <> 'analise_p1' then
    raise exception 'O parecer do Portão 1 só pode ser registrado com o projeto Em análise · Portão 1.';
  end if;

  select * into v from public.versoes
   where projeto_id = p_projeto and fase = 'perfil'
   order by numero desc limit 1;
  if not found then raise exception 'O projeto não tem ficha-perfil enviada.'; end if;

  insert into public.pareceres (
    projeto_id, versao_id, portao, tipo, preliminar_fin_ger,
    nota_estrategica, nota_economica, nota_financeira, nota_gerencial,
    just_estrategica, just_economica, just_financeira, just_gerencial,
    nota_ponderada, pesos_usados, teto_economica, just_acima_teto)
  values (
    p_projeto, v.id, 1, 'analista', true,
    (p_notas ->> 'estrategica')::smallint, (p_notas ->> 'economica')::smallint,
    (p_notas ->> 'financeira')::smallint, (p_notas ->> 'gerencial')::smallint,
    coalesce(p_justificativas ->> 'estrategica', ''), coalesce(p_justificativas ->> 'economica', ''),
    coalesce(p_justificativas ->> 'financeira', ''), coalesce(p_justificativas ->> 'gerencial', ''),
    p_nota_ponderada, p_pesos, p_teto, nullif(trim(coalesce(p_just_acima_teto, '')), ''))
  returning * into novo;

  -- Semáforo calculado pelo próprio banco (coluna gerada)
  if novo.semaforo = 'amarelo' and qtd = 0 then
    raise exception 'Parecer amarelo exige ao menos uma condição.';
  end if;
  if novo.semaforo <> 'amarelo' and qtd > 0 then
    raise exception 'Condições só são registradas em parecer amarelo.';
  end if;

  for c in select * from jsonb_to_recordset(coalesce(p_condicoes, '[]'::jsonb))
             as x(descricao text, dimensao text, prazo date, responsavel text)
  loop
    if coalesce(length(trim(c.descricao)), 0) = 0 or coalesce(length(trim(c.responsavel)), 0) = 0
       or c.prazo is null or c.dimensao is null then
      raise exception 'Cada condição precisa de descrição, dimensão, prazo e responsável.';
    end if;
    insert into public.condicoes (parecer_id, projeto_id, descricao, dimensao, prazo, responsavel)
      values (novo.id, p_projeto, trim(c.descricao), c.dimensao::public.dimensao_t, c.prazo, trim(c.responsavel));
  end loop;

  update public.projetos
     set semaforo_atual = novo.semaforo,
         nota_ponderada_atual = novo.nota_ponderada
   where id = p_projeto;

  insert into public.eventos (projeto_id, tipo, de, para, motivo)
    values (p_projeto, 'parecer', null, novo.semaforo::text,
            format('Parecer do Portão 1 (versão %s): %s%s', v.numero, novo.semaforo,
                   case when qtd > 0 then format(', %s condição(ões)', qtd) else '' end));
  return novo.id;
end $$;

-- ---------- Portão 2 (mesma regra do 004, com o teto) ----------
create or replace function public.registrar_parecer_portao2(
  p_projeto         uuid,
  p_tipo            public.tipo_parecer_t,   -- analista | revisor | consenso
  p_notas           jsonb,
  p_justificativas  jsonb,
  p_nota_ponderada  numeric,
  p_pesos           jsonb,
  p_condicoes       jsonb default '[]'::jsonb,
  p_teto            smallint default null,  -- teto sugerido pelo motor para a nota Econômica (1, 2 ou 3)
  p_just_acima_teto text default null       -- obrigatória se a nota Econômica passar do teto
) returns uuid
language plpgsql as $$
declare
  p public.projetos%rowtype;
  v public.versoes%rowtype;
  novo public.pareceres%rowtype;
  c record;
  qtd int := coalesce(jsonb_array_length(p_condicoes), 0);
  div text[];
  tem_revisor boolean;
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  select * into p from public.projetos where id = p_projeto for update;
  if not found then raise exception 'Projeto não encontrado.'; end if;

  select * into v from public.versoes
   where projeto_id = p_projeto and fase = 'proposta' order by numero desc limit 1;
  if not found then raise exception 'O projeto não tem proposta madura enviada.'; end if;

  if p_tipo = 'analista' then
    if p.status <> 'analise_p2' then
      raise exception 'O parecer do Portão 2 só pode ser registrado com o projeto Em análise · Portão 2.';
    end if;
  elsif p_tipo = 'revisor' then
    if p.status <> 'revisao_independente' then
      raise exception 'A revisão só pode ser registrada com o projeto Em revisão independente.';
    end if;
    if public.eh_autor_analista_p2(v.id) then
      raise exception 'A revisão independente precisa ser feita por outro analista da equipe GIIP.';
    end if;
    if qtd > 0 then raise exception 'As condições do amarelo são registradas pelo analista ou no consenso.'; end if;
  else -- consenso
    if p.status <> 'revisao_independente' then
      raise exception 'O consenso só pode ser registrado com o projeto Em revisão independente.';
    end if;
    select exists (select 1 from public.pareceres where versao_id = v.id and portao = 2 and tipo = 'revisor')
      into tem_revisor;
    if not tem_revisor then raise exception 'O consenso vem depois da revisão independente.'; end if;
    div := public.divergencia_portao2(v.id);
    if div is null or cardinality(div) = 0 then
      raise exception 'Não há divergência de 2 pontos ou mais: valem as notas do analista.';
    end if;
  end if;

  insert into public.pareceres (
    projeto_id, versao_id, portao, tipo, preliminar_fin_ger,
    nota_estrategica, nota_economica, nota_financeira, nota_gerencial,
    just_estrategica, just_economica, just_financeira, just_gerencial,
    nota_ponderada, pesos_usados, teto_economica, just_acima_teto)
  values (
    p_projeto, v.id, 2, p_tipo, false,
    (p_notas ->> 'estrategica')::smallint, (p_notas ->> 'economica')::smallint,
    (p_notas ->> 'financeira')::smallint, (p_notas ->> 'gerencial')::smallint,
    coalesce(p_justificativas ->> 'estrategica', ''), coalesce(p_justificativas ->> 'economica', ''),
    coalesce(p_justificativas ->> 'financeira', ''), coalesce(p_justificativas ->> 'gerencial', ''),
    p_nota_ponderada, p_pesos, p_teto, nullif(trim(coalesce(p_just_acima_teto, '')), ''))
  returning * into novo;

  if p_tipo <> 'revisor' then
    if novo.semaforo = 'amarelo' and qtd = 0 then
      raise exception 'Parecer amarelo exige ao menos uma condição.';
    end if;
    if novo.semaforo <> 'amarelo' and qtd > 0 then
      raise exception 'Condições só são registradas em parecer amarelo.';
    end if;
    for c in select * from jsonb_to_recordset(coalesce(p_condicoes, '[]'::jsonb))
               as x(descricao text, dimensao text, prazo date, responsavel text)
    loop
      if coalesce(length(trim(c.descricao)), 0) = 0 or coalesce(length(trim(c.responsavel)), 0) = 0
         or c.prazo is null or c.dimensao is null then
        raise exception 'Cada condição precisa de descrição, dimensão, prazo e responsável.';
      end if;
      insert into public.condicoes (parecer_id, projeto_id, descricao, dimensao, prazo, responsavel)
        values (novo.id, p_projeto, trim(c.descricao), c.dimensao::public.dimensao_t, c.prazo, trim(c.responsavel));
    end loop;

    -- O semáforo do projeto acompanha o parecer que vale (analista ou consenso)
    update public.projetos
       set semaforo_atual = novo.semaforo, nota_ponderada_atual = novo.nota_ponderada
     where id = p_projeto;
  end if;

  div := case when p_tipo = 'revisor' then public.divergencia_portao2(v.id) else null end;

  insert into public.eventos (projeto_id, tipo, de, para, motivo)
    values (p_projeto, 'parecer', null, novo.semaforo::text,
            format('Parecer do Portão 2 (%s, versão %s): %s%s%s', p_tipo, v.numero, novo.semaforo,
                   case when qtd > 0 and p_tipo <> 'revisor' then format(', %s condição(ões)', qtd) else '' end,
                   case when div is not null and cardinality(div) > 0
                        then format(' · divergência em %s', array_to_string(div, ', ')) else '' end));
  return novo.id;
end $$;

-- ---------- Permissões (as funções recriadas precisam do próprio grant; ver 003_permissoes.sql) ----------
revoke all on function public.registrar_parecer_portao1(uuid, jsonb, jsonb, numeric, jsonb, jsonb, smallint, text) from public;
revoke all on function public.registrar_parecer_portao2(uuid, public.tipo_parecer_t, jsonb, jsonb, numeric, jsonb, jsonb, smallint, text) from public;
grant execute on function public.registrar_parecer_portao1(uuid, jsonb, jsonb, numeric, jsonb, jsonb, smallint, text) to authenticated;
grant execute on function public.registrar_parecer_portao2(uuid, public.tipo_parecer_t, jsonb, jsonb, numeric, jsonb, jsonb, smallint, text) to authenticated;

-- avaliacoes_economicas já existe (schema.sql) e recebeu os grants no 003: nada a fazer aqui.
