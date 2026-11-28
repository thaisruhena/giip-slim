-- =====================================================================
-- Plataforma GIIP Slim · migração 003 · permissões do papel "authenticated"
-- Já executada no Supabase do projeto (28/11/2026). Registrada aqui para o histórico
-- e incluída no schema.sql, para que um projeto novo já nasça com ela.
--
-- Por quê: as regras de acesso por linha (RLS) só filtram depois que o papel tem
-- permissão na tabela. Sem estes "grants", quem está logado recebe "permission denied".
-- A proteção continua sendo a RLS: só e-mails ativos em public.equipe leem ou gravam,
-- e os gatilhos mantêm versoes, pareceres e eventos imutáveis.
--
-- Atenção: "on all ... in schema public" vale para o que existe quando o comando roda.
-- Tabelas ou funções criadas depois precisam do próprio grant na sua migração.
-- =====================================================================

grant usage on schema public to authenticated;
grant select, insert, update on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Nada para o papel anônimo (quem não está logado)
revoke all on all tables in schema public from anon;
