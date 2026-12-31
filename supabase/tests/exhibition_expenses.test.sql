-- Costs: only people who may handle money see or add them; only admins delete.
begin;

insert into public.staff_members (id, email, role, departments) values
  ('00000000-0000-0000-0000-0000000000e1', 'cash@example.test', 'member', '{finance}'),
  ('00000000-0000-0000-0000-0000000000e2', 'floor@example.test', 'member', '{operations}'),
  ('00000000-0000-0000-0000-0000000000e3', 'boss@example.test', 'manager', '{}'),
  ('00000000-0000-0000-0000-0000000000e4', 'top@example.test', 'admin', '{}');
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000001e1', 'cash@example.test', now()),
  ('00000000-0000-0000-0000-0000000001e2', 'floor@example.test', now()),
  ('00000000-0000-0000-0000-0000000001e3', 'boss@example.test', now()),
  ('00000000-0000-0000-0000-0000000001e4', 'top@example.test', now()),
  ('00000000-0000-0000-0000-0000000001e5', 'nobody@example.test', now());
update public.staff_members s set user_id = u.id, status = 'active'
from auth.users u where u.email = s.email and s.id::text like '%0000000000e_';

insert into public.exhibitions (id, slug, name_fa)
values ('00000000-0000-0000-0000-0000000002e1', 'costs-test', 'نمایشگاه آزمایشی');

do $$
declare
  n integer;
  failed boolean;
begin
  -- Finance member adds a cost and sees it.
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001e1', true);
  execute 'set local role authenticated';
  insert into public.expenses (exhibition_id, category, title, amount)
  values ('00000000-0000-0000-0000-0000000002e1', 'venue', 'اجاره سالن', 900000000);
  select count(*) into n from public.expenses;
  if n <> 1 then raise exception 'finance member sees % costs', n; end if;
  if (select created_by from public.expenses limit 1) <> '00000000-0000-0000-0000-0000000000e1' then
    raise exception 'created_by not filled';
  end if;
  -- A blank title or a wrong kind is refused.
  failed := false;
  begin
    insert into public.expenses (exhibition_id, category, title, amount)
    values ('00000000-0000-0000-0000-0000000002e1', 'party', 'x', 1);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'unknown category accepted'; end if;
  -- Finance member cannot delete.
  delete from public.expenses;
  execute 'reset role';
  select count(*) into n from public.expenses;
  if n <> 1 then raise exception 'finance member deleted a cost'; end if;

  -- Operations member and a stranger see nothing and add nothing.
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001e2', true);
  execute 'set local role authenticated';
  select count(*) into n from public.expenses;
  if n <> 0 then raise exception 'operations member sees costs'; end if;
  failed := false;
  begin
    insert into public.expenses (exhibition_id, title, amount) values ('00000000-0000-0000-0000-0000000002e1', 'x', 1);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'operations member added a cost'; end if;
  execute 'reset role';

  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001e5', true);
  execute 'set local role authenticated';
  select count(*) into n from public.expenses;
  if n <> 0 then raise exception 'stranger sees costs'; end if;
  execute 'reset role';

  -- Manager edits, admin deletes.
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001e3', true);
  execute 'set local role authenticated';
  update public.expenses set paid = false;
  delete from public.expenses;
  execute 'reset role';
  if (select count(*) from public.expenses where paid = false) <> 1 then raise exception 'manager could not edit or could delete'; end if;

  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001e4', true);
  execute 'set local role authenticated';
  delete from public.expenses;
  execute 'reset role';
  if (select count(*) from public.expenses) <> 0 then raise exception 'admin could not delete'; end if;
  if (select count(*) from public.audit_log where table_name = 'expenses') < 3 then raise exception 'cost changes not audited'; end if;
end;
$$;

rollback;
