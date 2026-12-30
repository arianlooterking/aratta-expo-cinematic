-- Visitors can file a request and read published posts, and nothing else.
-- Staff work the inbox; only managers and marketing publish.
begin;

-- Hosted storage lets signed-in accounts reach the table; the rules decide.
grant usage on schema storage to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
alter table storage.objects enable row level security;

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'boss@test.ir'),
  ('10000000-0000-4000-8000-000000000002', 'sales@test.ir'),
  ('10000000-0000-4000-8000-000000000003', 'viewer@test.ir'),
  ('10000000-0000-4000-8000-000000000004', 'marketing@test.ir'),
  ('10000000-0000-4000-8000-000000000005', 'outsider@test.ir');
insert into public.staff_members (id, user_id, email, display_name, role, status, departments) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'boss@test.ir', 'Boss', 'owner', 'active', '{executive}'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'sales@test.ir', 'Sales', 'member', 'active', '{sales}'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'viewer@test.ir', 'Viewer', 'viewer', 'active', '{sales}'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', 'marketing@test.ir', 'Marketing', 'member', 'active', '{marketing}');
insert into public.exhibitions (slug, name_fa, year_label, status, website_listed) values
  ('open-show', 'نمایشگاه آزمایشی', '1405', 'selling', true),
  ('secret-show', 'نمایشگاه پنهان', null, 'planning', false);

-- ------------------------------------------------------------------ visitors
set local role anon;

do $$
declare ref text;
begin
  ref := public.submit_website_inquiry('booth', '  مریم   رضایی ', 'غرفه ۱۸ متری', '۰۹۱۳ ۱۲۳ ۴۵۶۷', null, 'شرکت نمونه', 'نمایشگاه آزمایشی 1405', 18, 'fa');
  if ref !~ '^[0-9A-F]{8}$' then raise exception 'odd reference %', ref; end if;
  perform public.submit_website_inquiry('contact', 'John Doe', 'Hello', null, 'John@Example.com', null, 'نمایشگاه پنهان', null, 'en');
end $$;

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

select pg_temp.refused($q$select public.submit_website_inquiry('other', 'Test Name', 'x', '09131234567')$q$, 'inquiry:kind');
select pg_temp.refused($q$select public.submit_website_inquiry('booth', ' a ', 'x', '09131234567')$q$, 'inquiry:name');
select pg_temp.refused($q$select public.submit_website_inquiry('booth', 'Test Name', 'x', '12ab')$q$, 'inquiry:phone');
select pg_temp.refused($q$select public.submit_website_inquiry('booth', 'Test Name', 'x', null, 'nope')$q$, 'inquiry:email');
select pg_temp.refused($q$select public.submit_website_inquiry('booth', 'Test Name', 'x')$q$, 'inquiry:reach');
select pg_temp.refused($q$select public.submit_website_inquiry('booth', 'Test Name', '  ', '09131234567')$q$, 'inquiry:text');
select pg_temp.refused($q$select public.submit_website_inquiry('booth', 'Test Name', repeat('x', 6001), '09131234567')$q$, 'inquiry:text');
select pg_temp.refused($q$select count(*) from public.website_inquiries$q$, '42501');
select pg_temp.refused($q$insert into public.website_inquiries (kind, full_name, phone, message) values ('booth', 'Direct', '0913', 'x')$q$, '42501');
select pg_temp.refused($q$select count(*) from public.website_posts$q$, '42501');
select pg_temp.refused($q$select public.has_role('viewer')$q$, '42501');
select pg_temp.refused($q$select public.current_staff_id()$q$, '42501');

-- The same person cannot flood the inbox: five an hour.
do $$
begin
  for i in 1..4 loop
    perform public.submit_website_inquiry('booth', 'مریم رضایی', 'دوباره', '09131234567');
  end loop;
end $$;
select pg_temp.refused($q$select public.submit_website_inquiry('booth', 'مریم رضایی', 'ششمین', '09131234567')$q$, 'inquiry:later');

reset role;

do $$
declare r public.website_inquiries;
begin
  select * into r from public.website_inquiries where company = 'شرکت نمونه';
  if r.full_name <> 'مریم رضایی' or r.phone <> '09131234567' or r.area_m2 <> 18 then
    raise exception 'request was not cleaned: %', r;
  end if;
  if r.exhibition_id is distinct from (select id from public.exhibitions where slug = 'open-show') then
    raise exception 'the listed exhibition was not matched';
  end if;
  select * into r from public.website_inquiries where email = 'john@example.com';
  if r.exhibition_id is not null then raise exception 'an exhibition that is not on the website was matched'; end if;
  -- Sales members hear about it; the viewer and other departments do not.
  if (select count(*) from public.notifications where kind = 'website.inquiry' and recipient_id = '20000000-0000-4000-8000-000000000002') <> 6 then
    raise exception 'sales was not told';
  end if;
  if exists (select 1 from public.notifications where kind = 'website.inquiry' and recipient_id <> '20000000-0000-4000-8000-000000000002') then
    raise exception 'someone outside sales was told';
  end if;
  if (select count(*) from public.chat_messages where entity_type = 'website_inquiry') <> 6 then
    raise exception 'the sales channel did not get the line';
  end if;
  if exists (select 1 from public.chat_messages where entity_type = 'website_inquiry' and body like '%0913%') then
    raise exception 'a phone number was posted in the chat';
  end if;
end $$;

-- With nobody in sales, managers and above are told.
do $$
begin
  update public.staff_members set departments = '{logistics}' where id = '20000000-0000-4000-8000-000000000002';
  perform public.submit_website_inquiry('plan', 'Someone Else', 'plan please', null, 'else@example.com');
  if not exists (
    select 1 from public.notifications n join public.website_inquiries i on i.id = n.entity_id
    where i.email = 'else@example.com' and n.recipient_id = '20000000-0000-4000-8000-000000000001'
  ) then
    raise exception 'the owner was not told when sales is empty';
  end if;
  update public.staff_members set departments = '{sales}' where id = '20000000-0000-4000-8000-000000000002';
end $$;

-- -------------------------------------------------------------------- staff
create function pg_temp.act_as(who text) returns void language sql as $f$
  select set_config('request.jwt.claim.sub', who, true)
$f$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.act_as('10000000-0000-4000-8000-000000000002');
do $$
declare n int;
begin
  update public.website_inquiries set state = 'contacted', assignee_id = public.current_staff_id() where email = 'john@example.com';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'a sales member could not handle a request'; end if;
end $$;
select pg_temp.refused($q$update public.website_inquiries set message = 'changed'$q$, '42501');
select pg_temp.refused($q$insert into public.website_posts (slug, title_fa) values ('by-sales', 'x')$q$, '42501');
do $$
declare n int;
begin
  delete from public.website_inquiries;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'a member deleted requests'; end if;
end $$;

select pg_temp.act_as('10000000-0000-4000-8000-000000000003');
do $$
declare n int;
begin
  update public.website_inquiries set state = 'spam';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'a viewer changed requests'; end if;
end $$;

-- Someone signed in who is not staff sees nothing.
select pg_temp.act_as('10000000-0000-4000-8000-000000000005');
do $$
begin
  if exists (select 1 from public.website_inquiries) or exists (select 1 from public.website_posts) then
    raise exception 'an outsider can read the inbox or drafts';
  end if;
end $$;

select pg_temp.act_as('10000000-0000-4000-8000-000000000004');
insert into public.website_posts (slug, title_fa, body_fa, published, published_at) values
  ('out-now', 'خبر منتشرشده', 'متن', true, now() - interval '1 minute'),
  ('later', 'خبر فردا', 'متن', true, now() + interval '1 day'),
  ('draft', 'پیش‌نویس', 'متن', false, null);
insert into storage.objects (bucket_id, name) values ('website', 'a.jpg');
select pg_temp.refused($q$insert into public.website_posts (slug, title_fa) values ('Bad Slug', 'x')$q$, '23514');
select pg_temp.refused($q$insert into public.website_posts (slug, title_fa, published) values ('no-date', 'x', true)$q$, '23514');
select pg_temp.refused($q$update public.website_news set title_fa = 'x'$q$, '42501');

select pg_temp.act_as('10000000-0000-4000-8000-000000000002');
select pg_temp.refused($q$insert into storage.objects (bucket_id, name) values ('website', 'b.jpg')$q$, '42501');

reset role;
set local role anon;
do $$
begin
  if (select string_agg(slug, ',') from public.website_news) is distinct from 'out-now' then
    raise exception 'the website sees the wrong posts';
  end if;
end $$;
reset role;

rollback;
