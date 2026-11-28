-- =====================================================================
-- Plataforma GIIP Slim · esquema do banco (Supabase / PostgreSQL 15+)
-- Como usar: Supabase > SQL Editor > New query > colar tudo > Run.
-- Pode rodar uma única vez num projeto novo. Mudanças futuras vão em
-- arquivos numerados (supabase/002_....sql), nunca editando este.
-- =====================================================================

-- ---------- Tipos ----------
create type public.porte_t as enum ('pequeno','medio','grande');
create type public.status_t as enum ('rascunho','analise_p1','reformulacao','estudos','analise_p2',
  'revisao_independente','aguardando_cgip','carteira','loa','arquivado');
create type public.semaforo_t as enum ('verde','amarelo','vermelho');
create type public.fase_t as enum ('perfil','proposta');
create type public.tipo_parecer_t as enum ('analista','revisor','consenso');
create type public.situacao_condicao_t as enum ('aberta','cumprida','vencida');
create type public.dimensao_t as enum ('estrategica','economica','financeira','gerencial');

-- ---------- Funções de apoio ----------
create or replace function public.email_atual() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

-- ---------- 1. equipe ----------
create table public.equipe (
  email      text primary key check (email = lower(email)),
  nome       text not null,
  ativo      boolean not null default true,
  papel      text not null default 'giip',
  criado_em  timestamptz not null default now()
);

-- Quem está logado é da equipe ativa? (security definer para poder ler a tabela equipe dentro das políticas)
create or replace function public.eh_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.equipe e where e.email = public.email_atual() and e.ativo)
$$;
revoke all on function public.eh_equipe() from public;
grant execute on function public.eh_equipe() to authenticated;

-- ---------- 9. parametros (com vigência; nunca se edita, cria-se nova vigência) ----------
create table public.parametros (
  id               bigint generated always as identity primary key,
  chave            text not null,
  valor            jsonb not null,
  inicio_vigencia  date not null default current_date,
  fonte            text,
  criado_por       text not null default public.email_atual(),
  criado_em        timestamptz not null default now(),
  unique (chave, inicio_vigencia)
);

create view public.parametros_vigentes with (security_invoker = true) as
  select distinct on (chave) chave, valor, inicio_vigencia, fonte
  from public.parametros
  where inicio_vigencia <= current_date
  order by chave, inicio_vigencia desc;

create or replace function public.parametro(p_chave text) returns jsonb
language sql stable as $$
  select valor from public.parametros
  where chave = p_chave and inicio_vigencia <= current_date
  order by inicio_vigencia desc limit 1
$$;

-- ---------- 2. projetos ----------
create table public.projetos (
  id                      uuid primary key default gen_random_uuid(),
  nome                    text not null,
  orgao                   text not null,
  eixo                    text,
  regioes_funcionais      text[] not null default '{}',
  municipios              text[] not null default '{}',
  origem_recurso          text[] not null default '{}',
  codigo_origem           text,
  valor_estimado          numeric(16,2) check (valor_estimado is null or valor_estimado >= 0),
  porte                   public.porte_t,
  status                  public.status_t not null default 'rascunho',
  semaforo_atual          public.semaforo_t,
  nota_ponderada_atual    numeric(5,2),
  custeio_anual_estimado  numeric(16,2),
  potencial_ppp           boolean,
  teste_retroativo        boolean not null default false,
  rascunho_perfil         jsonb not null default '{}'::jsonb,   -- ficha em edição (o envio congela em versoes)
  rascunho_proposta       jsonb not null default '{}'::jsonb,   -- proposta madura em edição
  criado_por              text not null default public.email_atual(),
  criado_em               timestamptz not null default now(),
  atualizado_em           timestamptz not null default now()
);
create index on public.projetos (status);
create index on public.projetos (orgao);
create index on public.projetos (porte);

-- ---------- 3. versoes (append-only) ----------
create table public.versoes (
  id           uuid primary key default gen_random_uuid(),
  projeto_id   uuid not null references public.projetos(id),
  fase         public.fase_t not null,
  numero       int not null,
  conteudo     jsonb not null,
  enviada_por  text not null default public.email_atual(),
  enviada_em   timestamptz not null default now(),
  unique (projeto_id, fase, numero)
);

-- ---------- 4. avaliacoes_economicas ----------
create table public.avaliacoes_economicas (
  id                  uuid primary key default gen_random_uuid(),
  projeto_id          uuid not null references public.projetos(id),
  versao_id           uuid references public.versoes(id),
  entradas            jsonb not null,
  resultados          jsonb not null,
  alertas             jsonb not null default '[]'::jsonb,
  parametros_usados   jsonb not null,           -- cópia dos parâmetros vigentes no cálculo
  calculado_por       text not null default public.email_atual(),
  calculado_em        timestamptz not null default now()
);

-- ---------- 5. pareceres (append-only; só o caminho do PDF pode ser preenchido depois, uma vez) ----------
create table public.pareceres (
  id                 uuid primary key default gen_random_uuid(),
  projeto_id         uuid not null references public.projetos(id),
  versao_id          uuid not null references public.versoes(id),
  portao             smallint not null check (portao in (1,2)),
  tipo               public.tipo_parecer_t not null default 'analista',
  preliminar_fin_ger boolean not null default false,   -- Portão 1: Financeira e Gerencial preliminares
  nota_estrategica   smallint not null check (nota_estrategica between 0 and 3),
  nota_economica     smallint not null check (nota_economica between 0 and 3),
  nota_financeira    smallint not null check (nota_financeira between 0 and 3),
  nota_gerencial     smallint not null check (nota_gerencial between 0 and 3),
  just_estrategica   text not null check (length(trim(just_estrategica)) > 0),
  just_economica     text not null check (length(trim(just_economica)) > 0),
  just_financeira    text not null check (length(trim(just_financeira)) > 0),
  just_gerencial     text not null check (length(trim(just_gerencial)) > 0),
  teto_economica     smallint check (teto_economica between 0 and 3),   -- sugerido pelo motor
  just_acima_teto    text,
  -- Semáforo calculado pelo próprio banco: nunca é escolha manual
  semaforo           public.semaforo_t generated always as (
    case when least(nota_estrategica, nota_economica, nota_financeira, nota_gerencial) = 0 then 'vermelho'::public.semaforo_t
         when least(nota_estrategica, nota_economica, nota_financeira, nota_gerencial) = 1 then 'amarelo'::public.semaforo_t
         else 'verde'::public.semaforo_t end) stored,
  nota_ponderada     numeric(5,2),          -- calculada pela aplicação com os pesos vigentes
  pesos_usados       jsonb,
  pdf_caminho        text,
  autor              text not null default public.email_atual(),
  criado_em          timestamptz not null default now(),
  constraint nota_acima_do_teto_exige_justificativa check (teto_economica is null or nota_economica <= teto_economica or coalesce(length(trim(just_acima_teto)),0) > 0)
);
create index on public.pareceres (projeto_id, criado_em);

-- ---------- 6. condicoes (do amarelo; atualizáveis, nunca apagadas) ----------
create table public.condicoes (
  id             uuid primary key default gen_random_uuid(),
  parecer_id     uuid not null references public.pareceres(id),
  projeto_id     uuid not null references public.projetos(id),
  descricao      text not null,
  dimensao       public.dimensao_t not null,
  prazo          date not null,
  responsavel    text not null,
  situacao       public.situacao_condicao_t not null default 'aberta',
  evidencia      text,
  criado_por     text not null default public.email_atual(),
  criado_em      timestamptz not null default now(),
  atualizado_por text,
  atualizado_em  timestamptz,
  constraint condicao_cumprida_exige_evidencia check (situacao <> 'cumprida' or coalesce(length(trim(evidencia)),0) > 0)
);

-- ---------- 7. eventos (append-only) ----------
create table public.eventos (
  id          bigint generated always as identity primary key,
  projeto_id  uuid not null references public.projetos(id),
  tipo        text not null default 'status',   -- status | porte | versao | parecer | condicao | anexo | outro
  de          text,
  para        text,
  motivo      text,
  autor       text not null default public.email_atual(),
  criado_em   timestamptz not null default now()
);
create index on public.eventos (projeto_id, criado_em);

-- ---------- 8. anexos ----------
create table public.anexos (
  id           uuid primary key default gen_random_uuid(),
  projeto_id   uuid not null references public.projetos(id),
  versao_id    uuid references public.versoes(id),
  tipo         text not null check (tipo in ('estudo','licenca','projeto_basico','projeto_executivo','parecer_pdf','outro')),
  nome         text not null,
  caminho      text not null,          -- caminho no bucket "documentos"
  enviado_por  text not null default public.email_atual(),
  enviado_em   timestamptz not null default now()
);

-- =====================================================================
-- Gatilhos
-- =====================================================================

-- Imutabilidade
create or replace function public.bloquear_alteracao() returns trigger
language plpgsql as $$
begin
  raise exception 'Registro imutável (%): só é permitido acrescentar.', tg_table_name;
end $$;

create trigger versoes_imutavel before update or delete on public.versoes
  for each row execute function public.bloquear_alteracao();
create trigger eventos_imutavel before update or delete on public.eventos
  for each row execute function public.bloquear_alteracao();
create trigger parametros_imutavel before update or delete on public.parametros
  for each row execute function public.bloquear_alteracao();
create trigger avaliacoes_imutavel before update or delete on public.avaliacoes_economicas
  for each row execute function public.bloquear_alteracao();
create trigger anexos_sem_apagar before delete on public.anexos
  for each row execute function public.bloquear_alteracao();
create trigger condicoes_sem_apagar before delete on public.condicoes
  for each row execute function public.bloquear_alteracao();
create trigger projetos_sem_apagar before delete on public.projetos
  for each row execute function public.bloquear_alteracao();

-- Pareceres: só pode preencher pdf_caminho uma vez
create or replace function public.parecer_so_pdf() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Parecer não pode ser apagado.'; end if;
  if old.pdf_caminho is null and new.pdf_caminho is not null
     and (to_jsonb(new) - 'pdf_caminho' - 'semaforo') = (to_jsonb(old) - 'pdf_caminho' - 'semaforo') then
    return new;
  end if;
  raise exception 'Parecer imutável: só o PDF pode ser anexado, uma única vez.';
end $$;
create trigger pareceres_imutavel before update or delete on public.pareceres
  for each row execute function public.parecer_so_pdf();

-- Condições: registra quem atualizou
create or replace function public.condicao_carimbo() returns trigger
language plpgsql as $$
begin
  new.atualizado_por := public.email_atual();
  new.atualizado_em := now();
  new.criado_por := old.criado_por; new.criado_em := old.criado_em;
  new.parecer_id := old.parecer_id; new.projeto_id := old.projeto_id;
  return new;
end $$;
create trigger condicoes_carimbo before update on public.condicoes
  for each row execute function public.condicao_carimbo();

-- Porte calculado pelo valor, com os cortes vigentes; mudança de porte vira evento
create or replace function public.calcular_porte(v numeric) returns public.porte_t
language sql stable as $$
  select case
    when v is null then null
    when v <= (public.parametro('corte_pequeno_medio'))::numeric then 'pequeno'::public.porte_t
    when v <= (public.parametro('corte_medio_grande'))::numeric then 'medio'::public.porte_t
    else 'grande'::public.porte_t end
$$;

create or replace function public.projeto_antes() returns trigger
language plpgsql as $$
begin
  new.porte := public.calcular_porte(new.valor_estimado);
  new.atualizado_em := now();
  if tg_op = 'UPDATE' then
    new.criado_por := old.criado_por; new.criado_em := old.criado_em;
    if new.status is distinct from old.status
       and coalesce(current_setting('giip.via_mudar_status', true), '') <> 'sim' then
      raise exception 'Use a função mudar_status() para trocar o status (garante as regras e o histórico).';
    end if;
  else
    if new.status <> 'rascunho' and not new.teste_retroativo then
      raise exception 'Projeto novo começa como rascunho.';
    end if;
  end if;
  return new;
end $$;
create trigger projetos_antes before insert or update on public.projetos
  for each row execute function public.projeto_antes();

create or replace function public.projeto_depois() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.eventos (projeto_id, tipo, de, para, motivo)
      values (new.id, 'status', null, new.status::text,
              case when new.teste_retroativo then 'Importado para o teste retroativo' else 'Projeto cadastrado' end);
  elsif new.porte is distinct from old.porte then
    insert into public.eventos (projeto_id, tipo, de, para, motivo)
      values (new.id, 'porte', old.porte::text, new.porte::text, 'Reclassificação automática pela mudança do valor estimado');
  end if;
  return null;
end $$;
create trigger projetos_depois after insert or update on public.projetos
  for each row execute function public.projeto_depois();

-- =====================================================================
-- mudar_status: única porta para trocar status (regras da especificação)
-- =====================================================================
create or replace function public.mudar_status(p_projeto uuid, p_para public.status_t, p_motivo text default null)
returns void language plpgsql as $$
declare
  p public.projetos%rowtype;
  permitidas jsonb := '{
    "rascunho":["analise_p1","arquivado"],
    "analise_p1":["estudos","carteira","reformulacao"],
    "reformulacao":["rascunho","estudos","arquivado"],
    "estudos":["analise_p2","arquivado"],
    "analise_p2":["revisao_independente","aguardando_cgip","reformulacao"],
    "revisao_independente":["aguardando_cgip","reformulacao"],
    "aguardando_cgip":["carteira","reformulacao","arquivado"],
    "carteira":["loa","arquivado"],
    "loa":["arquivado"],
    "arquivado":["rascunho"]}'::jsonb;
begin
  if not public.eh_equipe() then raise exception 'Acesso negado.'; end if;
  select * into p from public.projetos where id = p_projeto for update;
  if not found then raise exception 'Projeto não encontrado.'; end if;
  if not (permitidas -> p.status::text) ? p_para::text then
    raise exception 'Transição não permitida: % → %.', p.status, p_para;
  end if;
  if p_para in ('arquivado','reformulacao') or p.status = 'arquivado' then
    if coalesce(length(trim(p_motivo)),0) = 0 then raise exception 'Informe o motivo.'; end if;
  end if;
  if p.status = 'analise_p1' and p_para = 'carteira' and p.porte <> 'pequeno' then
    raise exception 'Só projetos pequenos vão do Portão 1 direto para a carteira.';
  end if;
  if p.status = 'analise_p1' and p_para = 'estudos' and p.porte = 'pequeno' then
    raise exception 'Projeto pequeno não passa pelo Portão 2.';
  end if;
  if p_para = 'revisao_independente' and p.porte <> 'grande' then
    raise exception 'Revisão independente é só para projetos grandes.';
  end if;
  if p.status = 'analise_p2' and p_para = 'aguardando_cgip' and p.porte = 'grande' then
    raise exception 'Projeto grande precisa da revisão independente antes do CGIP.';
  end if;
  if p_para in ('analise_p2','loa') and exists (
       select 1 from public.condicoes c where c.projeto_id = p_projeto and c.situacao <> 'cumprida') then
    raise exception 'Há condições do amarelo em aberto: cumpra-as antes de seguir.';
  end if;
  perform set_config('giip.via_mudar_status', 'sim', true);
  update public.projetos set status = p_para where id = p_projeto;
  perform set_config('giip.via_mudar_status', '', true);
  insert into public.eventos (projeto_id, tipo, de, para, motivo)
    values (p_projeto, 'status', p.status::text, p_para::text, p_motivo);
end $$;
grant execute on function public.mudar_status(uuid, public.status_t, text) to authenticated;

-- =====================================================================
-- RLS: só e-mails ativos da equipe
-- =====================================================================
alter table public.equipe                enable row level security;
alter table public.parametros            enable row level security;
alter table public.projetos              enable row level security;
alter table public.versoes               enable row level security;
alter table public.avaliacoes_economicas enable row level security;
alter table public.pareceres             enable row level security;
alter table public.condicoes             enable row level security;
alter table public.eventos               enable row level security;
alter table public.anexos                enable row level security;

-- equipe: a equipe lê; incluir/desativar pessoas só pelo SQL Editor (ver docs/passo-a-passo.md)
create policy equipe_ler on public.equipe for select to authenticated using (public.eh_equipe());

create policy param_ler    on public.parametros for select to authenticated using (public.eh_equipe());
create policy param_criar  on public.parametros for insert to authenticated
  with check (public.eh_equipe() and criado_por = public.email_atual());

create policy proj_ler     on public.projetos for select to authenticated using (public.eh_equipe());
create policy proj_criar   on public.projetos for insert to authenticated
  with check (public.eh_equipe() and criado_por = public.email_atual());
create policy proj_editar  on public.projetos for update to authenticated
  using (public.eh_equipe()) with check (public.eh_equipe());

create policy vers_ler     on public.versoes for select to authenticated using (public.eh_equipe());
create policy vers_criar   on public.versoes for insert to authenticated
  with check (public.eh_equipe() and enviada_por = public.email_atual());

create policy aval_ler     on public.avaliacoes_economicas for select to authenticated using (public.eh_equipe());
create policy aval_criar   on public.avaliacoes_economicas for insert to authenticated
  with check (public.eh_equipe() and calculado_por = public.email_atual());

-- Revisor não vê as notas do analista até registrar as suas (dupla nota cega nos grandes)
create or replace function public.pode_ver_parecer_analista(p_projeto uuid, p_autor text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_autor = public.email_atual()
      or not exists (select 1 from public.projetos pr
                     where pr.id = p_projeto and pr.status = 'revisao_independente')
      or exists (select 1 from public.pareceres r
                 where r.projeto_id = p_projeto and r.portao = 2 and r.tipo = 'revisor'
                   and r.autor = public.email_atual())
$$;
grant execute on function public.pode_ver_parecer_analista(uuid, text) to authenticated;

create policy par_ler on public.pareceres for select to authenticated using (
  public.eh_equipe() and (tipo <> 'analista' or public.pode_ver_parecer_analista(projeto_id, autor)));
create policy par_criar on public.pareceres for insert to authenticated
  with check (public.eh_equipe() and autor = public.email_atual());
create policy par_pdf on public.pareceres for update to authenticated
  using (public.eh_equipe()) with check (public.eh_equipe());

create policy cond_ler     on public.condicoes for select to authenticated using (public.eh_equipe());
create policy cond_criar   on public.condicoes for insert to authenticated
  with check (public.eh_equipe() and criado_por = public.email_atual());
create policy cond_editar  on public.condicoes for update to authenticated
  using (public.eh_equipe()) with check (public.eh_equipe());

create policy ev_ler       on public.eventos for select to authenticated using (public.eh_equipe());
create policy ev_criar     on public.eventos for insert to authenticated
  with check (public.eh_equipe() and autor = public.email_atual());

create policy anx_ler      on public.anexos for select to authenticated using (public.eh_equipe());
create policy anx_criar    on public.anexos for insert to authenticated
  with check (public.eh_equipe() and enviado_por = public.email_atual());

-- Permissões do papel "authenticated" (incluídas a partir de supabase/003_permissoes.sql).
-- A RLS acima só filtra depois que o papel tem permissão na tabela; a proteção continua sendo a RLS.
grant usage on schema public to authenticated;
grant select, insert, update on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Nada para o papel anônimo
revoke all on all tables in schema public from anon;

-- =====================================================================
-- Armazenamento de arquivos: bucket privado "documentos"
-- Caminho sugerido: <projeto_id>/<versao ou "geral">/<arquivo>
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
  values ('documentos', 'documentos', false, 52428800)   -- 50 MB por arquivo
  on conflict (id) do nothing;

create policy doc_ler on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.eh_equipe());
create policy doc_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.eh_equipe());
-- sem políticas de update/delete: arquivos enviados não são trocados nem apagados

-- =====================================================================
-- Dados iniciais
-- =====================================================================
insert into public.equipe (email, nome) values ('thaisruhena@gmail.com', 'Thaís Ruhena Vieira');

insert into public.parametros (chave, valor, inicio_vigencia, fonte, criado_por) values
 ('corte_pequeno_medio', '10000000', '2026-01-01', 'GIIP Slim (Suplan, nov. 2026)', 'seed'),
 ('corte_medio_grande',  '100000000', '2026-01-01', 'GIIP Slim (Suplan, nov. 2026)', 'seed'),
 ('aviso_fronteira_porte', '0.10', '2026-01-01', 'Especificação v1', 'seed'),
 ('pesos_dimensoes', '{"estrategica":0.30,"economica":0.30,"financeira":0.25,"gerencial":0.15}', '2026-01-01', 'GIIP Slim (Suplan, nov. 2026)', 'seed'),
 ('taxa_social_desconto', '0.085', '2026-01-01', 'Catálogo de Parâmetros, ME/Ipea 2022', 'seed'),
 ('salario_minimo', '1621', '2026-01-01', 'Protótipo AvaliaRS', 'seed'),
 ('fc_mo_maior_qualificacao_sul', '0.78836', '2026-01-01', 'Catálogo de Parâmetros, ME/Ipea 2022', 'seed'),
 ('fc_mo_menor_qualificacao_sul', '0.76235', '2026-01-01', 'Catálogo de Parâmetros, ME/Ipea 2022', 'seed'),
 ('fc_padrao', '0.935', '2026-01-01', 'Catálogo de Parâmetros, ME/Ipea 2022', 'seed'),
 ('fc_gasto_publico', '1.33', '2026-01-01', 'Catálogo de Parâmetros, ME/Ipea 2022', 'seed'),
 ('umbral_risco_desastre', '6', '2026-01-01', 'Protótipo AvaliaRS', 'seed'),
 ('tir_faixas', '{"inviavel_abaixo":0.057,"viavel_acima":0.114}', '2026-01-01', 'Catálogo de Parâmetros, ME/Ipea 2022', 'seed'),
 ('preco_social_carbono', '[[2020,139.90],[2025,159.09],[2030,180.14],[2050,304.57]]', '2026-01-01', 'Catálogo de Parâmetros, ME/Ipea 2022 (R$/tCO2e)', 'seed'),
 ('fatores_conversao_categorias', '{"Edificações (obra civil, reforma)": 0.962, "Obras de infraestrutura (rodovias, drenagem, saneamento)": 0.947, "Serviços especializados para construção (projeto, supervisão)": 0.989, "Equipamentos de informática – nacional": 0.999, "Equipamentos de informática – importado": 0.84, "Máquinas e equipamentos mecânicos – nacional": 1.056, "Máquinas e equipamentos mecânicos – importado": 0.913, "Máquinas, aparelhos e materiais elétricos": 0.878, "Móveis": 0.895, "Outros bens e serviços (fator de conversão padrão)": 0.935, "Energia elétrica": 0.84, "Telecomunicações e internet": 0.879, "Software e serviços de informação": 0.971, "Manutenção de máquinas e equipamentos": 0.965, "Manutenção de computadores": 0.959, "Óleo diesel": 0.941, "Gasolina": 0.782, "Mão de obra de maior qualificação – Sul": 0.78836, "Mão de obra de menor qualificação – Sul": 0.76235, "Terreno (sempre entra, sem correção)": 1.0, "Já a preço social (FC = 1)": 1.0, "Receita (só na avaliação privada)": 0.0}', '2026-01-01', 'Catálogo de Parâmetros, ME/Ipea 2022', 'seed'),
 ('orgaos', '["CM","DAER","PORTOS","SDR","SEAPI","SEDAC","SEDES","SEDUC","SEDUR","SEFAZ","SEHAB","SELT","SERG","SES","SOP","SPGG","SSP","UERGS"]', '2026-01-01', 'Definição da Etapa 0 (27/11/2026)', 'seed'),
 ('fontes_recurso', '["Tesouro","Funrigs"]', '2026-01-01', 'Definição da Etapa 0 (27/11/2026)', 'seed'),
 ('eixos', '[]', '2026-01-01', 'Em aberto: usar os eixos do Funrigs no teste', 'seed'),
 ('regioes_funcionais', '["RF1","RF2","RF3","RF4","RF5","RF6","RF7","RF8","RF9"]', '2026-01-01', 'Regiões Funcionais de Planejamento do RS', 'seed');
