-- Reading a long list asked "is this person on the staff?" once for every row.
-- With a few thousand companies in the portal that alone took most of a second
-- per page. Wrapped in a sub-select the database asks once per request and
-- reuses the answer. Who may read what does not change.
--
-- https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select

do $$
declare
  p record;
begin
  for p in
    select tablename, policyname
    from pg_catalog.pg_policies
    where schemaname = 'public' and cmd = 'SELECT' and qual in ('is_staff()', 'public.is_staff()')
  loop
    execute format(
      'alter policy %I on public.%I using ((select public.is_staff()))',
      p.policyname, p.tablename
    );
  end loop;
end;
$$;

alter policy audit_select on public.audit_log
  using ((select public.has_role('manager')));

alter policy notifications_select on public.notifications
  using (recipient_id = (select public.current_staff_id()));
