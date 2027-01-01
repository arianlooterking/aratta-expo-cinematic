-- Profile pictures, and who hears about an access request. Rolls back.
begin;

create schema pa_test;
create or replace function pa_test.as_user(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  execute 'set local role authenticated';
end;
$$;
create or replace function pa_test.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  execute 'set local role anon';
end;
$$;
create or replace function pa_test.as_service() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;
create or replace function pa_test.expect_error(sql text, label text, pattern text default null) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if pattern is not null and sqlerrm !~ pattern then
      raise exception 'wrong failure for %: %', label, sqlerrm;
    end if;
    return;
  end;
  raise exception 'expected failure: %', label;
end;
$$;
create or replace function pa_test.expect(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then
    raise exception 'assertion failed: %', label;
  end if;
end;
$$;
grant usage on schema pa_test to public;
grant execute on all functions in schema pa_test to public;

insert into public.staff_members (id, email, role, status) values
  ('00000000-0000-0000-0000-0000000000f1', 'owner@example.test', 'owner', 'invited'),
  ('00000000-0000-0000-0000-0000000000f2', 'admin@example.test', 'admin', 'invited'),
  ('00000000-0000-0000-0000-0000000000f3', 'manager@example.test', 'manager', 'invited'),
  ('00000000-0000-0000-0000-0000000000f4', 'gone@example.test', 'admin', 'suspended');
insert into auth.users (id, email, email_confirmed_at) values
  ('10000000-0000-0000-0000-0000000000f1', 'owner@example.test', now()),
  ('10000000-0000-0000-0000-0000000000f2', 'admin@example.test', now()),
  ('10000000-0000-0000-0000-0000000000f3', 'manager@example.test', now());

-- Rights --------------------------------------------------------------------
select pa_test.expect(
  not has_function_privilege('anon', 'public.access_request_set_avatar(text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.set_my_avatar(text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.avatar_upload_allowed(text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.avatar_is_mine(text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.notify_access_request()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.access_request_settled()', 'EXECUTE'),
  'only signed-in accounts set a picture, and nobody calls the triggers');
select pa_test.expect(
  (select public and file_size_limit = 524288 and allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
   from storage.buckets where id = 'avatars'),
  'photos are small pictures only');

-- A new request -------------------------------------------------------------
select pa_test.as_anon();
select public.access_request_sign_up('new@example.test', 'a-long-password', 'Sara Ahmadi', '09123456789', 'Acme', 'Buyer');
select pa_test.as_service();
create temporary table ids on commit drop as
  select r.id as request, r.user_id as account from public.access_requests r where r.email = 'new@example.test';
grant select on ids to authenticated, anon;
select pa_test.expect(
  (select array_agg(recipient_id order by recipient_id) = array['00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2']::uuid[]
   from public.notifications where kind = 'access.requested' and entity_id = (select request from ids)),
  'every active owner and admin hears about it, and nobody else');
select pa_test.expect(
  (select bool_and(title like '%Sara Ahmadi' and body = 'new@example.test · Acme · Buyer' and link = '/staff/team?tab=requests' and read_at is null)
   from public.notifications where kind = 'access.requested'),
  'the notification says who and opens the list');

-- Uploading while the request waits -------------------------------------------
select pa_test.as_user((select account from ids));
insert into storage.objects (bucket_id, name) values ('avatars', (select account from ids) || '/photo-1.webp');
select pa_test.expect_error($$insert into storage.objects (bucket_id, name) values ('avatars', '10000000-0000-0000-0000-0000000000f1/photo.webp')$$, 'not in someone else''s folder', 'row-level security');
select pa_test.expect_error($$insert into storage.objects (bucket_id, name) values ('avatars', auth.uid() || '/page.html')$$, 'pictures only', 'row-level security');
select pa_test.expect_error($$insert into storage.objects (bucket_id, name) values ('avatars', auth.uid() || '/a/b.webp')$$, 'no folders inside', 'row-level security');
select pa_test.expect_error($$insert into storage.objects (bucket_id, name) values ('website', auth.uid() || '/photo.webp')$$, 'not in the news pictures', 'row-level security');
insert into storage.objects (bucket_id, name) select 'avatars', auth.uid() || '/photo-' || n || '.webp' from generate_series(2, 10) n;
select pa_test.expect_error($$insert into storage.objects (bucket_id, name) values ('avatars', auth.uid() || '/photo-11.webp')$$, 'at most ten files', 'row-level security');
delete from storage.objects where bucket_id = 'avatars' and name <> auth.uid() || '/photo-1.webp';
select pa_test.expect((select count(*) from storage.objects where bucket_id = 'avatars') = 1, 'they can delete their own');

select public.access_request_set_avatar('preset:5');
select pa_test.expect((select avatar = 'preset:5' from public.access_requests), 'a built-in picture');
select public.access_request_set_avatar('avatars/' || auth.uid() || '/photo-1.webp');
select pa_test.expect_error($$select public.access_request_set_avatar('avatars/10000000-0000-0000-0000-0000000000f1/photo.webp')$$, 'not someone else''s photo', 'access_request:picture');
select pa_test.expect_error($$select public.access_request_set_avatar('https://example.test/track.gif')$$, 'no outside addresses', 'access_request:picture');
select pa_test.expect_error($$select public.set_my_avatar('preset:5')$$, 'not a colleague yet', 'No active staff');
select pa_test.expect((select count(*) from public.notifications) = 0, 'and they read no notifications');

-- Approval ------------------------------------------------------------------
select pa_test.as_user('10000000-0000-0000-0000-0000000000f2');
select pa_test.expect((select avatar like 'avatars/%/photo-1.webp' from public.access_requests), 'the admin sees the picture');
select public.access_request_approve((select request from ids), 'member');
select pa_test.as_service();
select pa_test.expect(
  (select avatar_url = 'avatars/' || (select account from ids) || '/photo-1.webp' from public.staff_members where email = 'new@example.test'),
  'approval carries the picture over');
select pa_test.expect(
  not exists (select 1 from public.notifications where kind = 'access.requested' and read_at is null),
  'and settles it in every admin''s bell');

-- The new colleague changes it themselves -----------------------------------
select pa_test.as_user((select account from ids));
insert into storage.objects (bucket_id, name) values ('avatars', auth.uid() || '/photo-2.webp');
select pa_test.expect((select avatar_url like '%/photo-2.webp' from public.set_my_avatar('avatars/' || auth.uid() || '/photo-2.webp')), 'a colleague uploads a new one');
select pa_test.expect_error($$select public.set_my_avatar('avatars/10000000-0000-0000-0000-0000000000f1/photo.webp')$$, 'only their own', 'Choose one');
select pa_test.expect_error($$select public.access_request_set_avatar('preset:1')$$, 'the request is closed', 'access_request:decided');

-- Declined: no picture anywhere, no more uploads ----------------------------
select pa_test.as_anon();
select public.access_request_sign_up('no@example.test', 'a-long-password', 'Not Ours', '09123456780');
select pa_test.as_user('10000000-0000-0000-0000-0000000000f1');
select pa_test.expect((select count(*) from public.notifications where kind = 'access.requested' and read_at is null) = 1, 'the owner has one new notification');
select public.access_request_decline((select id from public.access_requests where email = 'no@example.test'));
select pa_test.expect((select count(*) from public.notifications where kind = 'access.requested' and read_at is null) = 0, 'gone once declined');
select pa_test.as_service();
create temporary table declined on commit drop as select user_id from public.access_requests where email = 'no@example.test';
grant select on declined to authenticated;
select pa_test.as_user((select user_id from declined));
select pa_test.expect_error($$insert into storage.objects (bucket_id, name) values ('avatars', auth.uid() || '/photo.webp')$$, 'a declined person uploads nothing', 'row-level security');
select pa_test.as_service();

rollback;
