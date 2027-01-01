-- What each colleague has learned in the portal, and the thanks they get from
-- managers. Together with the work already on record (tasks, calls, handovers,
-- problems) these make the badges and the work record under "Learn and badges".
--
-- learning_progress: one row per person and lesson. People write only their own
-- row, and its numbers only go up. Everyone on staff can see who knows what.
-- recognitions: a manager thanks a colleague, with a reason. Seen by that
-- colleague and by managers, never written for yourself.

create table public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_members (id) on delete cascade default public.current_staff_id(),
  lesson text not null check (lesson ~ '^[a-z][a-z0-9-]{1,39}$'),
  tours integer not null default 0 check (tours between 0 and 10000),
  quizzes integer not null default 0 check (quizzes between 0 and 10000),
  practices integer not null default 0 check (practices between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id, lesson)
);

create or replace function public.learning_progress_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.staff_id := old.staff_id;
    new.lesson := old.lesson;
    new.created_at := old.created_at;
    -- Two devices may save at the same time: what was learned is never lost.
    new.tours := greatest(new.tours, old.tours);
    new.quizzes := greatest(new.quizzes, old.quizzes);
    new.practices := greatest(new.practices, old.practices);
  else
    new.created_at := now();
  end if;
  return new;
end;
$$;

create trigger learning_progress_write before insert or update on public.learning_progress
for each row execute function public.learning_progress_before_write();

alter table public.learning_progress enable row level security;
create policy learning_progress_select on public.learning_progress
  for select to authenticated using ((select public.is_staff()));
create policy learning_progress_insert on public.learning_progress
  for insert to authenticated with check (staff_id = (select public.current_staff_id()));
create policy learning_progress_update on public.learning_progress
  for update to authenticated
  using (staff_id = (select public.current_staff_id())) with check (staff_id = (select public.current_staff_id()));

revoke all on public.learning_progress from anon, authenticated;
grant select, insert, update on public.learning_progress to authenticated;

create table public.recognitions (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_members (id) on delete cascade,
  given_by uuid references public.staff_members (id) on delete set null default public.current_staff_id(),
  kind text not null default 'thanks' check (kind in ('thanks', 'teamwork', 'quality', 'initiative', 'customer', 'month')),
  note text not null check (length(btrim(note)) between 3 and 600),
  created_at timestamptz not null default now()
);

create index recognitions_staff_idx on public.recognitions (staff_id, created_at desc);

create or replace function public.recognition_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- The giver and the moment are never taken from the browser.
  if auth.uid() is not null then
    new.given_by := public.current_staff_id();
    new.created_at := now();
  end if;
  new.note := btrim(new.note);
  return new;
end;
$$;

create trigger recognitions_write before insert on public.recognitions
for each row execute function public.recognition_before_insert();

create or replace function public.notify_recognition()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, actor_id, kind, title, body, entity_type, entity_id, link)
  select new.staff_id, new.given_by, 'recognition.given',
         coalesce('قدردانی از طرف ' || (select s.display_name from public.staff_members s where s.id = new.given_by), 'از شما قدردانی شد'),
         new.note, 'recognition', new.id, '/staff/learn?tab=badges';
  return new;
end;
$$;
revoke all on function public.notify_recognition() from public, anon, authenticated;

create trigger recognitions_notify after insert on public.recognitions
for each row execute function public.notify_recognition();
create trigger recognitions_audit after insert or update or delete on public.recognitions
for each row execute function public.audit_row();

alter table public.recognitions enable row level security;
create policy recognitions_select on public.recognitions
  for select to authenticated
  using (staff_id = (select public.current_staff_id()) or (select public.has_role('manager')));
create policy recognitions_insert on public.recognitions
  for insert to authenticated
  with check ((select public.has_role('manager')) and staff_id <> (select public.current_staff_id()));
-- Taken back by whoever gave it, or by an admin. There is no editing.
create policy recognitions_delete on public.recognitions
  for delete to authenticated
  using ((select public.has_role('manager')) and (given_by = (select public.current_staff_id()) or (select public.has_role('admin'))));

revoke all on public.recognitions from anon, authenticated;
grant select, insert, delete on public.recognitions to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.learning_progress, public.recognitions;
  end if;
end;
$$;
