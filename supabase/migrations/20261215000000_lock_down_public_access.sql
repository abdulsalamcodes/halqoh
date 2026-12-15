-- Halqoh: lock the public (anon) key down to what the public site needs.
--
-- The site's public pages read published sessions with the anon key, which is
-- in the browser by design. Before this migration the admin page also wrote
-- with it (or with a service key shipped to the browser), so anyone could
-- change or delete sessions. Admin changes now go through the server, which
-- uses the service role key (that role bypasses row level security).
--
-- Run this once in the Supabase SQL editor (or with `supabase db push`).
-- It is safe to run again.

begin;

-- ── halqahs: public can read published sessions only ────────────────────────
alter table public.halqahs enable row level security;

-- Drop every existing policy on the table, so no older permissive policy
-- (for example "allow all for anon") survives next to the new one.
do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'halqahs'
  loop
    execute format('drop policy %I on public.halqahs', pol.policyname);
  end loop;
end $$;

revoke all on table public.halqahs from anon, authenticated;
grant select on table public.halqahs to anon, authenticated;

create policy "Public can read published sessions"
  on public.halqahs
  for select
  to anon, authenticated
  using (status = 'published');

grant all on table public.halqahs to service_role;

-- ── admin_login_attempts: server-only record for sign-in rate limiting ──────
create table if not exists public.admin_login_attempts (
  id bigint generated always as identity primary key,
  ip text not null check (char_length(ip) <= 64),
  attempted_at timestamptz not null default now()
);

create index if not exists admin_login_attempts_ip_time
  on public.admin_login_attempts (ip, attempted_at desc);

-- Row level security on with no policies: only the service role (the admin
-- API on the server) can read or write it.
alter table public.admin_login_attempts enable row level security;
revoke all on table public.admin_login_attempts from anon, authenticated;
grant select, insert, delete on table public.admin_login_attempts to service_role;

commit;
