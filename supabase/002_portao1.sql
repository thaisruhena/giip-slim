-- =====================================================================
-- Plataforma GIIP Slim · migração 002 · Portão 1 (Etapa 1)
-- Como usar: Supabase > SQL Editor > New query > colar tudo > Run. Rodar uma vez.
--
-- Não altera nenhuma tabela. Cria três funções que fazem, de uma vez só
-- (ou tudo grava, ou nada grava), as operações de várias etapas:
--   1. enviar_ficha_perfil  → congela a versão, atualiza o valor e muda o status para Portão 1
--   2. registrar_parecer_portao1 → grava as notas, as condições do amarelo e o semáforo do projeto
--   3. cumprir_condicao     → marca a condição como cumprida, com evidência
-- Todas usam as regras de acesso (RLS) de quem está logado e a mudar_status() existente.
-- =====================================================================

-- ---------- 1. Enviar a ficha-perfil ao Portão 1 ----------
create or replace function public.enviar_ficha_perfil(
  p_projeto  uuid,
  p_conteudo jsonb,      -- {identificacao: {...}, campos: {...}} congelado em versoes
  p_valor    numeric,    -- campo 8: custo estimado de investimento (define o porte)
  p_custeio  numeric,    -- campo 10: custeio anual estimado
  p_ppp      boolean     -- campo 5: potencial de PPP
) returns int
language plpgsql as $$
declare
  p public.projetos%rowtype;
  n int;
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  select * into p from public.projetos where id = p_projeto for update;
  if not found then raise exception 'Projeto não encontrado.'; end if;
  if p.status <> 'rascunho' then
    raise exception 'A ficha só pode ser enviada com o projeto em Rascunho.';
  end if;
  if p_conteudo is null or jsonb_typeof(p_conteudo) <> 'object' or not (p_conteudo ? 'campos') then
    raise exception 'Ficha vazia: preencha os campos antes de enviar.';
  end if;
  if p_valor is null or p_valor <= 0 then
    raise exception 'Informe o custo estimado de investimento (campo 8).';
  end if;
  if p_custeio is null or p_custeio < 0 then
    raise exception 'Informe o custeio anual estimado (campo 10).';
  end if;

  select coalesce(max(numero), 0) + 1 into n
    from public.versoes where projeto_id = p_projeto and fase = 'perfil';

  insert into public.versoes (projeto_id, fase, numero, conteudo)
    values (p_projeto, 'perfil', n, p_conteudo);

  -- O gatilho projetos_antes recalcula o porte; se mudar, projetos_depois grava o evento de porte.
  update public.projetos
     set valor_estimado = p_valor,
         custeio_anual_estimado = p_custeio,
         potencial_ppp = p_ppp
   where id = p_projeto;

  insert into public.eventos (projeto_id, tipo, de, para, motivo)
    values (p_projeto, 'versao', null, 'perfil v' || n, format('Ficha-perfil enviada (versão %s)', n));

  perform public.mudar_status(p_projeto, 'analise_p1', format('Ficha-perfil enviada (versão %s)', n));
  return n;
end $$;

revoke all on function public.enviar_ficha_perfil(uuid, jsonb, numeric, numeric, boolean) from public;
grant execute on function public.enviar_ficha_perfil(uuid, jsonb, numeric, numeric, boolean) to authenticated;

-- ---------- 2. Registrar o parecer do Portão 1 ----------
create or replace function public.registrar_parecer_portao1(
  p_projeto         uuid,
  p_notas           jsonb,   -- {"estrategica":0..3, "economica":..., "financeira":..., "gerencial":...}
  p_justificativas  jsonb,   -- {"estrategica":"...", ...}
  p_nota_ponderada  numeric, -- calculada pela aplicação com os pesos vigentes
  p_pesos           jsonb,   -- pesos usados no cálculo
  p_condicoes       jsonb default '[]'::jsonb  -- [{descricao, dimensao, prazo, responsavel}], obrigatórias no amarelo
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
    nota_ponderada, pesos_usados)
  values (
    p_projeto, v.id, 1, 'analista', true,
    (p_notas ->> 'estrategica')::smallint, (p_notas ->> 'economica')::smallint,
    (p_notas ->> 'financeira')::smallint, (p_notas ->> 'gerencial')::smallint,
    coalesce(p_justificativas ->> 'estrategica', ''), coalesce(p_justificativas ->> 'economica', ''),
    coalesce(p_justificativas ->> 'financeira', ''), coalesce(p_justificativas ->> 'gerencial', ''),
    p_nota_ponderada, p_pesos)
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

revoke all on function public.registrar_parecer_portao1(uuid, jsonb, jsonb, numeric, jsonb, jsonb) from public;
grant execute on function public.registrar_parecer_portao1(uuid, jsonb, jsonb, numeric, jsonb, jsonb) to authenticated;

-- ---------- 3. Cumprir uma condição do amarelo ----------
create or replace function public.cumprir_condicao(p_condicao uuid, p_evidencia text)
returns void
language plpgsql as $$
declare
  c public.condicoes%rowtype;
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  if coalesce(length(trim(p_evidencia)), 0) = 0 then
    raise exception 'Para marcar a condição como cumprida, descreva a evidência.';
  end if;
  select * into c from public.condicoes where id = p_condicao for update;
  if not found then raise exception 'Condição não encontrada.'; end if;
  if c.situacao = 'cumprida' then raise exception 'Esta condição já foi cumprida.'; end if;

  update public.condicoes set situacao = 'cumprida', evidencia = trim(p_evidencia) where id = p_condicao;

  insert into public.eventos (projeto_id, tipo, de, para, motivo)
    values (c.projeto_id, 'condicao', c.situacao::text, 'cumprida',
            format('Condição cumprida: %s', left(c.descricao, 120)));
end $$;

revoke all on function public.cumprir_condicao(uuid, text) from public;
grant execute on function public.cumprir_condicao(uuid, text) to authenticated;

-- =====================================================================
-- Eixos (opcional, quando a lista estiver definida)
-- Enquanto a lista "eixos" estiver vazia, o site deixa digitar o eixo livremente.
-- Para cadastrar a lista, troque os nomes abaixo, tire os "--" e rode só este trecho:
--
-- insert into public.parametros (chave, valor, inicio_vigencia, fonte, criado_por) values
--   ('eixos', '["Eixo A", "Eixo B", "Eixo C"]', current_date, 'Eixos do Funrigs', 'sql-editor');
-- =====================================================================
