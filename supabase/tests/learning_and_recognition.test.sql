-- Learning: own row only, numbers never go down, all staff may look.
-- Recognition: managers give it, never to themselves; seen by that person and managers.
begin;

insert into public.staff_members (id, email, display_name, role, departments) values
  ('00000000-0000-0000-0000-0000000000f1', 'new@example.test', 'Newcomer', 'member', '{operations}'),
  ('00000000-0000-0000-0000-0000000000f2', 'peer@example.test', 'Peer', 'member', '{sales}'),
  ('00000000-0000-0000-0000-0000000000f3', 'lead@example.test', 'Lead', 'manager', '{}'),
  ('00000000-0000-0000-0000-0000000000f4', 'lead2@example.test', 'Lead two', 'manager', '{}'),
  ('00000000-0000-0000-0000-0000000000f5', 'gm@example.test', 'GM', 'admin', '{}');
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000001f1', 'new@example.test', now()),
  ('00000000-0000-0000-0000-0000000001f2', 'peer@example.test', now()),
  ('00000000-0000-0000-0000-0000000001f3', 'lead@example.test', now()),
  ('00000000-0000-0000-0000-0000000001f4', 'lead2@example.test', now()),
  ('00000000-0000-0000-0000-0000000001f5', 'gm@example.test', now()),
  ('00000000-0000-0000-0000-0000000001f6', 'nobody@example.test', now());
update public.staff_members s set user_id = u.id, status = 'active'
from auth.users u where u.email = s.email and s.id::text like '%0000000000f_';

do $$
declare
  n integer;
  failed boolean;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001f1', true);
  execute 'set local role authenticated';
  -- The newcomer saves a lesson; the row is theirs without saying so.
  insert into public.learning_progress (lesson, tours, quizzes) values ('map', 2, 1);
  if (select staff_id from public.learning_progress) <> '00000000-0000-0000-0000-0000000000f1' then raise exception 'not their own row'; end if;
  -- An older phone saves lower numbers: nothing is lost, and the row can't move to someone else.
  update public.learning_progress set tours = 1, practices = 1, staff_id = '00000000-0000-0000-0000-0000000000f2';
  if not exists (select 1 from public.learning_progress where staff_id = '00000000-0000-0000-0000-0000000000f1' and tours = 2 and quizzes = 1 and practices = 1) then
    raise exception 'progress was lost or moved';
  end if;
  failed := false;
  begin
    insert into public.learning_progress (staff_id, lesson, quizzes) values ('00000000-0000-0000-0000-0000000000f2', 'map', 1);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'wrote a lesson for a colleague'; end if;
  failed := false;
  begin
    insert into public.learning_progress (lesson) values ('Not A Lesson!');
  exception when others then failed := true;
  end;
  if not failed then raise exception 'odd lesson name accepted'; end if;
  failed := false;
  begin
    delete from public.learning_progress;
  exception when others then failed := true;
  end;
  if not failed then raise exception 'progress can be deleted'; end if;
  -- A member cannot thank anyone.
  failed := false;
  begin
    insert into public.recognitions (staff_id, note) values ('00000000-0000-0000-0000-0000000000f2', 'well done');
  exception when others then failed := true;
  end;
  if not failed then raise exception 'a member gave recognition'; end if;
  execute 'reset role';

  -- A colleague sees who knows what, but changes nothing.
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001f2', true);
  execute 'set local role authenticated';
  select count(*) into n from public.learning_progress;
  if n <> 1 then raise exception 'colleague sees % lessons', n; end if;
  update public.learning_progress set tours = 99;
  execute 'reset role';
  if exists (select 1 from public.learning_progress where tours = 99) then raise exception 'colleague changed a lesson'; end if;

  -- A manager thanks the newcomer. The giver is filled in by the database.
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001f3', true);
  execute 'set local role authenticated';
  insert into public.recognitions (staff_id, given_by, kind, note)
  values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f5', 'teamwork', '  Stayed late to finish booth 12  ');
  if (select given_by from public.recognitions) <> '00000000-0000-0000-0000-0000000000f3' then raise exception 'giver can be faked'; end if;
  if (select note from public.recognitions) <> 'Stayed late to finish booth 12' then raise exception 'note not trimmed'; end if;
  failed := false;
  begin
    insert into public.recognitions (staff_id, note) values ('00000000-0000-0000-0000-0000000000f3', 'I am great');
  exception when others then failed := true;
  end;
  if not failed then raise exception 'a manager thanked themselves'; end if;
  failed := false;
  begin
    update public.recognitions set note = 'changed';
  exception when others then failed := true;
  end;
  if not failed then raise exception 'recognition can be edited'; end if;
  execute 'reset role';
  select count(*) into n from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000000f1' and kind = 'recognition.given';
  if n <> 1 then raise exception 'the colleague heard % times', n; end if;

  -- The newcomer sees it, the peer and a stranger don't, another manager can't take it back, the admin can.
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001f1', true);
  execute 'set local role authenticated';
  select count(*) into n from public.recognitions;
  execute 'reset role';
  if n <> 1 then raise exception 'newcomer sees % thanks', n; end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001f2', true);
  execute 'set local role authenticated';
  select count(*) into n from public.recognitions;
  execute 'reset role';
  if n <> 0 then raise exception 'peer reads thanks meant for someone else'; end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001f6', true);
  execute 'set local role authenticated';
  select (select count(*) from public.recognitions) + (select count(*) from public.learning_progress) into n;
  execute 'reset role';
  if n <> 0 then raise exception 'stranger reads records'; end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001f4', true);
  execute 'set local role authenticated';
  delete from public.recognitions;
  execute 'reset role';
  if (select count(*) from public.recognitions) <> 1 then raise exception 'another manager removed it'; end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001f5', true);
  execute 'set local role authenticated';
  delete from public.recognitions;
  execute 'reset role';
  if (select count(*) from public.recognitions) <> 0 then raise exception 'admin could not remove it'; end if;
  if (select count(*) from public.audit_log where table_name = 'recognitions') < 2 then raise exception 'recognition not audited'; end if;
end;
$$;

rollback;
