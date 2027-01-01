-- Website content: staff read it, only website editors change it, every
-- published copy is kept, visitors see published copies and nothing else.
begin;

grant usage on schema storage to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
alter table storage.objects enable row level security;

insert into auth.users (id, email) values
  ('11000000-0000-4000-8000-000000000001', 'boss@test.ir'),
  ('11000000-0000-4000-8000-000000000002', 'sales@test.ir'),
  ('11000000-0000-4000-8000-000000000003', 'viewer@test.ir'),
  ('11000000-0000-4000-8000-000000000004', 'marketing@test.ir'),
  ('11000000-0000-4000-8000-000000000005', 'editor@test.ir');
insert into public.staff_members (id, user_id, email, display_name, role, status, departments, website_editor) values
  ('21000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', 'boss@test.ir', 'Boss', 'owner', 'active', '{executive}', false),
  ('21000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000002', 'sales@test.ir', 'Sales', 'member', 'active', '{sales}', false),
  ('21000000-0000-4000-8000-000000000003', '11000000-0000-4000-8000-000000000003', 'viewer@test.ir', 'Viewer', 'viewer', 'active', '{sales}', false),
  ('21000000-0000-4000-8000-000000000004', '11000000-0000-4000-8000-000000000004', 'marketing@test.ir', 'Marketing', 'member', 'active', '{marketing}', false),
  ('21000000-0000-4000-8000-000000000005', '11000000-0000-4000-8000-000000000005', 'editor@test.ir', 'Editor', 'viewer', 'active', '{}', true);

create function pg_temp.refused(q text, code text) returns void language plpgsql as $f$
begin
  begin
    execute q;
  exception when others then
    if sqlerrm = code or sqlstate = code then return; end if;
    raise exception 'expected %, got % %', code, sqlstate, sqlerrm;
  end;
  raise exception 'not refused (%): %', code, q;
end $f$;

create function pg_temp.act_as(who text) returns void language sql as $f$
  select set_config('request.jwt.claim.sub', who, true), set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$f$;

grant execute on function pg_temp.refused(text, text) to authenticated, anon;
grant execute on function pg_temp.act_as(text) to authenticated;

set local role authenticated;

-- A salesperson sees the content but cannot change it.
select pg_temp.act_as('11000000-0000-4000-8000-000000000002');
select pg_temp.refused($q$insert into public.website_content (key, draft) values ('layout', '{"order":[]}')$q$, '42501');
select pg_temp.refused($q$insert into public.website_media (path, kind) values ('media/a.webp', 'image')$q$, '42501');
select pg_temp.refused($q$insert into storage.objects (bucket_id, name) values ('website', 'media/x.webp')$q$, '42501');

-- A viewer with the website right can: drafts, publishing, the library and files.
select pg_temp.act_as('11000000-0000-4000-8000-000000000005');
insert into public.website_content (key, draft, updated_by) values ('area.hero', '{"title":{"fa":"تازه","en":"New"}}', '21000000-0000-4000-8000-000000000005');
insert into public.website_media (path, kind, name, alt_fa) values ('media/a.webp', 'image', 'a', 'عکس');
insert into storage.objects (bucket_id, name) values ('website', 'media/a.webp');
update public.website_content set published = draft, draft = null, published_at = now(), published_by = '21000000-0000-4000-8000-000000000005' where key = 'area.hero';
update public.website_content set draft = '{"title":{"fa":"دوم","en":"Second"}}' where key = 'area.hero';
-- Saving a draft is not publishing: still one kept copy.
do $$
begin
  if (select count(*) from public.website_content_versions where content_key = 'area.hero') <> 1 then
    raise exception 'a draft made a version';
  end if;
end $$;
update public.website_content set published = draft, draft = null, published_at = now() where key = 'area.hero';
do $$
begin
  if (select count(*) from public.website_content_versions where content_key = 'area.hero') <> 2 then
    raise exception 'publishing did not keep a version';
  end if;
  if (select published_by from public.website_content_versions where content_key = 'area.hero' order by published_at desc, data->'title'->>'en' desc limit 1) is null then
    raise exception 'the version does not say who published it';
  end if;
end $$;
-- Versions are written by the trigger only.
select pg_temp.refused($q$insert into public.website_content_versions (content_key, data) values ('area.hero', '{}')$q$, '42501');
select pg_temp.refused($q$update public.website_content_versions set data = '{}'$q$, '42501');
-- Keys and sizes are checked.
select pg_temp.refused($q$insert into public.website_content (key, draft) values ('../etc', '{}')$q$, '23514');
select pg_temp.refused($q$insert into public.website_content (key, draft) values ('block.not-a-uuid', '{}')$q$, '23514');
select pg_temp.refused($q$insert into public.website_content (key, draft) values ('area.about', '[1,2]')$q$, '23514');
select pg_temp.refused($q$insert into public.website_media (path, kind) values ('../../x', 'image')$q$, '23514');
select pg_temp.refused($q$insert into public.website_media (path, kind) values ('media/b.exe', 'program')$q$, '23514');

-- Marketing members are editors by department.
select pg_temp.act_as('11000000-0000-4000-8000-000000000004');
insert into public.website_content (key, draft) values ('block.3f8a2c1e-4b5d-4e6f-8a9b-0c1d2e3f4a5b', '{"type":"text","title":{"fa":"بخش تازه","en":"New part"}}');

-- A plain viewer reads but cannot write or delete.
select pg_temp.act_as('11000000-0000-4000-8000-000000000003');
do $$
begin
  if (select count(*) from public.website_content) <> 2 then raise exception 'staff cannot read the content'; end if;
  if (select count(*) from public.website_media) <> 1 then raise exception 'staff cannot read the library'; end if;
end $$;
update public.website_content set draft = '{}' where key = 'area.hero';
delete from public.website_media;
do $$
begin
  if (select draft from public.website_content where key = 'area.hero') is not null then raise exception 'a viewer changed a draft'; end if;
  if (select count(*) from public.website_media) <> 1 then raise exception 'a viewer deleted a file'; end if;
end $$;

-- Only administrators give the right.
select pg_temp.act_as('11000000-0000-4000-8000-000000000004');
update public.staff_members set website_editor = true where id = '21000000-0000-4000-8000-000000000002';
select pg_temp.act_as('11000000-0000-4000-8000-000000000001');
do $$
begin
  if (select website_editor from public.staff_members where id = '21000000-0000-4000-8000-000000000002') then
    raise exception 'a member gave the website right';
  end if;
end $$;
update public.staff_members set website_editor = true where id = '21000000-0000-4000-8000-000000000002';
select pg_temp.act_as('11000000-0000-4000-8000-000000000002');
update public.website_content set draft = '{"title":{"fa":"از فروش","en":"From sales"}}' where key = 'area.hero';
do $$
begin
  if (select draft->'title'->>'en' from public.website_content where key = 'area.hero') is distinct from 'From sales' then
    raise exception 'the right did not take effect';
  end if;
end $$;

-- ------------------------------------------------------------------ visitors
set local role anon;
select pg_temp.refused($q$select count(*) from public.website_content$q$, '42501');
select pg_temp.refused($q$select count(*) from public.website_media$q$, '42501');
select pg_temp.refused($q$select count(*) from public.website_content_versions$q$, '42501');
select pg_temp.refused($q$select public.can_manage_website()$q$, '42501');
do $$
declare
  shown jsonb;
begin
  -- Published copies only: the added block has a draft and nothing published.
  if (select count(*) from public.website_live_content) <> 1 then raise exception 'drafts reach the public view'; end if;
  select published into shown from public.website_live_content where key = 'area.hero';
  if shown->'title'->>'en' <> 'Second' then raise exception 'the public view shows the wrong copy: %', shown; end if;
end $$;
select pg_temp.refused($q$select draft from public.website_live_content$q$, '42703');

reset role;

do $$
begin
  if (select file_size_limit from storage.buckets where id = 'website') <> 52428800 then
    raise exception 'films do not fit in the website bucket';
  end if;
end $$;

rollback;
