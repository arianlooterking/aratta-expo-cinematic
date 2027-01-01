-- The wrapped read rules let in exactly the same people, and the check runs
-- once per request instead of once per row.
begin;

do $$
declare
  slow text;
  wrapped integer;
begin
  select string_agg(tablename || '.' || policyname, ', ') into slow
  from pg_policies
  where schemaname = 'public' and cmd = 'SELECT' and qual in ('is_staff()', 'public.is_staff()');
  if slow is not null then
    raise exception 'read rules still checked once per row: %', slow;
  end if;
  select count(*) into wrapped
  from pg_policies
  where schemaname = 'public' and cmd = 'SELECT' and qual ~ '^\( SELECT (public\.)?is_staff\(\) AS is_staff\)$';
  if wrapped < 23 then
    raise exception 'only % read rules are wrapped', wrapped;
  end if;
end;
$$;

insert into public.staff_members (id, email, role) values
  ('00000000-0000-0000-0000-0000000000f1', 'reader@example.test', 'member'),
  ('00000000-0000-0000-0000-0000000000f2', 'gone@example.test', 'member'),
  ('00000000-0000-0000-0000-0000000000f3', 'lead@example.test', 'manager');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000001f1', 'reader@example.test'),
  ('00000000-0000-0000-0000-0000000001f2', 'gone@example.test'),
  ('00000000-0000-0000-0000-0000000001f3', 'lead@example.test'),
  ('00000000-0000-0000-0000-0000000001f4', 'stranger@example.test');
update public.staff_members s set user_id = u.id from auth.users u where u.email = s.email and s.user_id is null and s.id::text like '%0000000000f_';
update public.staff_members set status = 'active' where id::text like '%0000000000f_';
update public.staff_members set status = 'suspended' where id = '00000000-0000-0000-0000-0000000000f2';

insert into public.companies (id, name_fa) values ('00000000-0000-0000-0000-0000000002f1', 'شرکت نمونه');
insert into public.notifications (recipient_id, kind, title) values
  ('00000000-0000-0000-0000-0000000000f1', 'test', 'mine'),
  ('00000000-0000-0000-0000-0000000000f3', 'test', 'not mine');

do $$
declare
  who record;
  n integer;
begin
  for who in
    select * from (values
      ('00000000-0000-0000-0000-0000000001f1', 1, false),
      ('00000000-0000-0000-0000-0000000001f2', 0, false),
      ('00000000-0000-0000-0000-0000000001f3', 1, true),
      ('00000000-0000-0000-0000-0000000001f4', 0, false)
    ) as t (uid, companies, audit)
  loop
    perform set_config('request.jwt.claim.sub', who.uid, true);
    execute 'set local role authenticated';
    select count(*) into n from public.companies where id = '00000000-0000-0000-0000-0000000002f1';
    if n <> who.companies then raise exception '% sees % companies', who.uid, n; end if;
    select count(*) into n from public.audit_log;
    if (n > 0) <> who.audit then raise exception '% sees % audit rows', who.uid, n; end if;
    select count(*) into n from public.notifications where title = 'not mine';
    if n <> (case when who.uid like '%1f3' then 1 else 0 end) then raise exception '% reads another inbox', who.uid; end if;
    execute 'reset role';
  end loop;
end;
$$;

rollback;
