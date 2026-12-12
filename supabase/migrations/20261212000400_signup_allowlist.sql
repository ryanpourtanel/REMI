-- =============================================================================
-- Rémi — seules deux adresses e-mail peuvent créer un compte.
-- À brancher dans Dashboard → Authentication → Hooks → « Before User Created »
-- (type Postgres, fonction public.hook_before_user_created).
-- Puis renseigner les deux adresses :
--   insert into private.allowed_emails (email) values ('ryan@…'), ('marie@…');
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.allowed_emails (
  email text primary key check (email = lower(email))
);

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare
  v_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if exists (select 1 from private.allowed_emails where email = v_email) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Rémi est une application privée.'
  ));
end $$;

revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
do $$ begin
  execute 'grant usage on schema private to supabase_auth_admin';
  execute 'grant select on private.allowed_emails to supabase_auth_admin';
  execute 'grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin';
exception when undefined_object then
  raise notice 'Rôle supabase_auth_admin absent (environnement de test) : droits ignorés.';
end $$;
