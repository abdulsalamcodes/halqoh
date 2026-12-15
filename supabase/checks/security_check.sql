-- Read-only checks to run in the Supabase SQL editor after the migration.
-- Nothing here changes data.

-- 1. Tables in the public schema without row level security. Each one is
--    readable and writable with the public anon key unless its grants say
--    otherwise. Expect no rows.
select schemaname, tablename
from pg_tables
where schemaname = 'public' and not rowsecurity;

-- 2. Every policy in the public schema. For halqahs, expect only
--    "Public can read published sessions" (SELECT, status = 'published').
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 3. What the anon and authenticated roles may do on each table.
--    For halqahs, expect SELECT only. For admin_login_attempts, expect nothing.
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
group by table_name, grantee
order by table_name, grantee;

-- 4. Storage buckets and whether they are public. A public bucket's files can
--    be read by anyone with the link.
select id, name, public from storage.buckets order by name;
