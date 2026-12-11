-- =====================================================================
-- Plataforma GIIP Slim · migração 004 · Portão 2 (Etapa 2)
-- Como usar: Supabase > SQL Editor > New query > colar tudo > Run. Rodar uma vez.
--
-- 1. anexos.item_checklist: liga o anexo a um item do checklist do campo 12 (maturidade)
-- 2. enviar_proposta: congela a proposta madura e muda o status para Em análise · Portão 2
-- 3. registrar_parecer_portao2: parecer do analista, do revisor (grandes) ou de consenso
-- 4. avancar_portao2: segue para Revisão independente (grandes) ou Aguardando CGIP,
--    conferindo pareceres, revisão e consenso
-- Decisões de 28/11/2026: sem divergência valem as notas do analista; com divergência
-- (2 pontos ou mais em alguma dimensão) vale o consenso; o revisor é outra pessoa.
-- =====================================================================

-- ---------- 1. Anexo ligado a item do checklist ----------
alter table public.anexos add column if not exists item_checklist text
  check (item_checklist is null or item_checklist in
    ('estudo_viabilidade','projeto_basico','projeto_executivo','licenca_ambiental','terreno','outros'));

-- ---------- Funções de apoio (security definer: o revisor não pode ler o parecer do analista) ----------

-- O usuário logado é o autor do último parecer do analista desta versão? (não revela notas)
create or replace function public.eh_autor_analista_p2(p_versao uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select pa.autor = public.email_atual() from public.pareceres pa
     where pa.versao_id = p_versao and pa.portao = 2 and pa.tipo = 'analista'
     order by pa.criado_em desc limit 1), false)
$$;

-- Dimensões em que analista e revisor diferem em 2 pontos ou mais (últimos pareceres da versão).
-- Devolve null enquanto não houver os dois pareceres: antes da revisão, não revela nada.
-- (array_append em vez de "dims || 'texto'": o Postgres lia o texto sem tipo como array e dava
--  "malformed array literal". Corrigido em 28/11/2026, já aplicado no Supabase do projeto.)
create or replace function public.divergencia_portao2(p_versao uuid) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare
  a public.pareceres%rowtype;
  r public.pareceres%rowtype;
  dims text[] := '{}';
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  select * into a from public.pareceres where versao_id = p_versao and portao = 2 and tipo = 'analista'
   order by criado_em desc limit 1;
  select * into r from public.pareceres where versao_id = p_versao and portao = 2 and tipo = 'revisor'
   order by criado_em desc limit 1;
  if a.id is null or r.id is null then return null; end if;
  if abs(a.nota_estrategica - r.nota_estrategica) >= 2 then dims := array_append(dims, 'estrategica'::text); end if;
  if abs(a.nota_economica   - r.nota_economica)   >= 2 then dims := array_append(dims, 'economica'::text);   end if;
  if abs(a.nota_financeira  - r.nota_financeira)  >= 2 then dims := array_append(dims, 'financeira'::text);  end if;
  if abs(a.nota_gerencial   - r.nota_gerencial)   >= 2 then dims := array_append(dims, 'gerencial'::text);   end if;
  return dims;
end $$;

-- Parecer que vale no Portão 2: consenso posterior à revisão; senão, o do analista.
create or replace function public.parecer_vigente_portao2(p_versao uuid) returns public.pareceres
language plpgsql stable security definer set search_path = public as $$
declare
  c public.pareceres%rowtype;
  r public.pareceres%rowtype;
  a public.pareceres%rowtype;
begin
  select * into r from public.pareceres where versao_id = p_versao and portao = 2 and tipo = 'revisor'
   order by criado_em desc limit 1;
  select * into c from public.pareceres where versao_id = p_versao and portao = 2 and tipo = 'consenso'
   order by criado_em desc limit 1;
  if c.id is not null and (r.id is null or c.criado_em > r.criado_em) then return c; end if;
  select * into a from public.pareceres where versao_id = p_versao and portao = 2 and tipo = 'analista'
   order by criado_em desc limit 1;
  return a;
end $$;
-- Uso interno de avancar_portao2 (que roda como dono); ninguém logado chama direto,
-- para o revisor não ver o parecer do analista antes de registrar o seu.
revoke all on function public.parecer_vigente_portao2(uuid) from public, authenticated;

-- ---------- 2. Enviar a proposta madura ao Portão 2 ----------
create or replace function public.enviar_proposta(
  p_projeto  uuid,
  p_conteudo jsonb,     -- proposta congelada em versoes (fase 'proposta')
  p_valor    numeric,   -- custo total de investimento atualizado (pode mudar o porte)
  p_custeio  numeric    -- custeio anual médio após a entrega
) returns int
language plpgsql as $$
declare
  p public.projetos%rowtype;
  n int;
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  select * into p from public.projetos where id = p_projeto for update;
  if not found then raise exception 'Projeto não encontrado.'; end if;
  if p.status <> 'estudos' then
    raise exception 'A proposta só pode ser enviada com o projeto Em estudos.';
  end if;
  if p.porte not in ('medio','grande') then
    raise exception 'A proposta madura vale só para projetos médios e grandes.';
  end if;
  if p_conteudo is null or jsonb_typeof(p_conteudo) <> 'object' then
    raise exception 'Proposta vazia.';
  end if;
  if p_valor is null or p_valor <= 0 then
    raise exception 'Informe o custo total de investimento da proposta.';
  end if;

  select coalesce(max(numero), 0) + 1 into n
    from public.versoes where projeto_id = p_projeto and fase = 'proposta';

  insert into public.versoes (projeto_id, fase, numero, conteudo)
    values (p_projeto, 'proposta', n, p_conteudo);

  -- Valor atualizado: o gatilho recalcula o porte e registra a reclassificação, se houver.
  update public.projetos
     set valor_estimado = p_valor,
         custeio_anual_estimado = coalesce(p_custeio, custeio_anual_estimado)
   where id = p_projeto;

  insert into public.eventos (projeto_id, tipo, de, para, motivo)
    values (p_projeto, 'versao', null, 'proposta v' || n, format('Proposta madura enviada (versão %s)', n));

  -- mudar_status confere as condições do amarelo em aberto
  perform public.mudar_status(p_projeto, 'analise_p2', format('Proposta madura enviada (versão %s)', n));
  return n;
end $$;

-- ---------- 3. Registrar parecer do Portão 2 ----------
create or replace function public.registrar_parecer_portao2(
  p_projeto         uuid,
  p_tipo            public.tipo_parecer_t,   -- analista | revisor | consenso
  p_notas           jsonb,
  p_justificativas  jsonb,
  p_nota_ponderada  numeric,
  p_pesos           jsonb,
  p_condicoes       jsonb default '[]'::jsonb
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
    nota_ponderada, pesos_usados)
  values (
    p_projeto, v.id, 2, p_tipo, false,
    (p_notas ->> 'estrategica')::smallint, (p_notas ->> 'economica')::smallint,
    (p_notas ->> 'financeira')::smallint, (p_notas ->> 'gerencial')::smallint,
    coalesce(p_justificativas ->> 'estrategica', ''), coalesce(p_justificativas ->> 'economica', ''),
    coalesce(p_justificativas ->> 'financeira', ''), coalesce(p_justificativas ->> 'gerencial', ''),
    p_nota_ponderada, p_pesos)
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

-- ---------- 4. Avançar no Portão 2 ----------
-- Em análise · Portão 2 → Revisão independente (grande) ou Aguardando CGIP (médio)
-- Em revisão independente → Aguardando CGIP (com revisão e, se houver divergência, consenso)
-- security definer: precisa ler o parecer do analista para conferir, mesmo quando quem chama é o revisor
-- (a função só devolve o status de destino, nunca as notas).
create or replace function public.avancar_portao2(p_projeto uuid, p_motivo text default null)
returns public.status_t
language plpgsql security definer set search_path = public as $$
declare
  p public.projetos%rowtype;
  v public.versoes%rowtype;
  vig public.pareceres%rowtype;
  div text[];
  tem_revisor boolean;
  destino public.status_t;
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  select * into p from public.projetos where id = p_projeto for update;
  if not found then raise exception 'Projeto não encontrado.'; end if;
  select * into v from public.versoes
   where projeto_id = p_projeto and fase = 'proposta' order by numero desc limit 1;
  if not found then raise exception 'O projeto não tem proposta madura enviada.'; end if;

  if p.status = 'analise_p2' then
    if not exists (select 1 from public.pareceres where versao_id = v.id and portao = 2 and tipo = 'analista') then
      raise exception 'Registre o parecer do Portão 2 antes de seguir.';
    end if;
    vig := public.parecer_vigente_portao2(v.id);
    if vig.semaforo = 'vermelho' then
      raise exception 'Parecer vermelho: o projeto vai para reformulação, não segue no Portão 2.';
    end if;
    destino := case when p.porte = 'grande' then 'revisao_independente' else 'aguardando_cgip' end;

  elsif p.status = 'revisao_independente' then
    select exists (select 1 from public.pareceres where versao_id = v.id and portao = 2 and tipo = 'revisor')
      into tem_revisor;
    if not tem_revisor then raise exception 'Registre a revisão independente antes de seguir.'; end if;
    div := public.divergencia_portao2(v.id);
    vig := public.parecer_vigente_portao2(v.id);
    if cardinality(div) > 0 and vig.tipo <> 'consenso' then
      raise exception 'Há divergência de 2 pontos ou mais: registre o parecer de consenso antes de seguir.';
    end if;
    if vig.semaforo = 'vermelho' then
      raise exception 'Parecer vermelho: o projeto vai para reformulação, não segue para o CGIP.';
    end if;
    destino := 'aguardando_cgip';

  else
    raise exception 'O projeto não está no Portão 2.';
  end if;

  perform public.mudar_status(p_projeto, destino,
    coalesce(nullif(trim(p_motivo), ''), format('Portão 2 concluído (parecer %s)', vig.semaforo)));
  return destino;
end $$;

-- ---------- Permissões (as funções novas precisam do próprio grant; ver 003_permissoes.sql) ----------
revoke all on function public.eh_autor_analista_p2(uuid) from public;
revoke all on function public.divergencia_portao2(uuid) from public;
revoke all on function public.enviar_proposta(uuid, jsonb, numeric, numeric) from public;
revoke all on function public.registrar_parecer_portao2(uuid, public.tipo_parecer_t, jsonb, jsonb, numeric, jsonb, jsonb) from public;
revoke all on function public.avancar_portao2(uuid, text) from public;

grant execute on function public.eh_autor_analista_p2(uuid) to authenticated;
grant execute on function public.divergencia_portao2(uuid) to authenticated;
grant execute on function public.enviar_proposta(uuid, jsonb, numeric, numeric) to authenticated;
grant execute on function public.registrar_parecer_portao2(uuid, public.tipo_parecer_t, jsonb, jsonb, numeric, jsonb, jsonb) to authenticated;
grant execute on function public.avancar_portao2(uuid, text) to authenticated;

-- =====================================================================
-- Para testar a revisão independente é preciso um segundo e-mail na equipe.
-- Troque o e-mail e o nome, tire os "--" e rode só este trecho; depois, em
-- Authentication > Users > Add user > Send invitation, convide o mesmo e-mail.
--
-- insert into public.equipe (email, nome) values ('segundo.email@exemplo.com', 'Nome do revisor');
-- =====================================================================
