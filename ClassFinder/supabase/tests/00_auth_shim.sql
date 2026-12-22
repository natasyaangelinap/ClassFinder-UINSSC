-- HANYA UNTUK PENGUJIAN LOKAL di PostgreSQL biasa (bukan Supabase).
-- Meniru bagian minimal skema `auth` Supabase: auth.users, auth.uid(), role anon/authenticated.
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb default '{}'::jsonb
);
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $$;
grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- meniru default Supabase: hak luas diberikan otomatis ke tabel baru di public
alter default privileges in schema public grant all on tables to anon, authenticated;
