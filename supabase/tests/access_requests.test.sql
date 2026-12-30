-- Access requests: self-registration, Google / Apple sign-in for outsiders,
-- linking invited colleagues, and who may approve or decline. Rolls back.
begin;

create schema ar_test;

create or replace function ar_test.as_user(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  execute 'set local role authenticated';
end;
$$;

create or replace function ar_test.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  execute 'set local role anon';
end;
$$;

create or replace function ar_test.as_service() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;

create or replace function ar_test.expect_error(sql text, label text, pattern text default null) returns void language plpgsql as $$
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

create or replace function ar_test.expect(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then
    raise exception 'assertion failed: %', label;
  end if;
end;
$$;

-- Signs up through the anon function as a visitor would.
create or replace function ar_test.sign_up(p_email text, p_name text default 'Visitor') returns void language plpgsql as $$
begin
  perform public.access_request_sign_up(p_email, 'a-long-password', p_name, '0912 345 6789', 'Acme', 'Buyer', 'Stand partner');
end;
$$;

grant usage on schema ar_test to public;
grant execute on all functions in schema ar_test to public;

-- Fixture staff ------------------------------------------------------------
insert into public.staff_members (id, email, role, departments) values
  ('00000000-0000-0000-0000-0000000000c1', 'owner@example.test', 'owner', '{executive}'),
  ('00000000-0000-0000-0000-0000000000c2', 'admin@example.test', 'admin', '{executive}'),
  ('00000000-0000-0000-0000-0000000000c3', 'member@example.test', 'member', '{sales}'),
  -- Invited by an admin, never signed in.
  ('00000000-0000-0000-0000-0000000000c4', 'invited@example.test', 'member', '{sales}'),
  ('00000000-0000-0000-0000-0000000000c5', 'colleague@example.test', 'viewer', '{}'),
  ('00000000-0000-0000-0000-0000000000c6', 'unchecked@example.test', 'viewer', '{}');
insert into auth.users (id, email, email_confirmed_at) values
  ('10000000-0000-0000-0000-0000000000c1', 'owner@example.test', now()),
  ('10000000-0000-0000-0000-0000000000c2', 'admin@example.test', now()),
  ('10000000-0000-0000-0000-0000000000c3', 'member@example.test', now());
insert into public.teams (id, name_fa, member_ids) values
  ('40000000-0000-0000-0000-0000000000c1', 'فروش', '{}');

-- Grants: the minimum, and RLS on -------------------------------------------
select ar_test.expect(
  not has_table_privilege('authenticated', 'public.access_requests', 'INSERT')
  and not has_table_privilege('authenticated', 'public.access_requests', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.access_requests', 'DELETE')
  and has_table_privilege('authenticated', 'public.access_requests', 'SELECT')
  and not has_table_privilege('anon', 'public.access_requests', 'SELECT')
  and not has_table_privilege('service_role', 'public.access_requests', 'INSERT'),
  'requests are read-only through the API');
select ar_test.expect(
  not has_table_privilege('authenticated', 'public.access_settings', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.access_request_signups', 'SELECT')
  and not has_table_privilege('anon', 'public.access_request_signups', 'INSERT'),
  'settings and the signup log cannot be written directly');
select ar_test.expect(
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.access_requests'::regclass, 'public.access_settings'::regclass, 'public.access_request_signups'::regclass)),
  'row level security on every new table');
select ar_test.expect(
  has_function_privilege('anon', 'public.access_request_sign_up(text, text, text, text, text, text, text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.access_request_sign_up(text, text, text, text, text, text, text)', 'EXECUTE')
  and has_function_privilege('anon', 'public.access_requests_open()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.access_request_save(text, text, text, text, text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.access_request_approve(uuid, public.staff_role, public.department[], uuid[])', 'EXECUTE')
  and not has_function_privilege('anon', 'public.access_request_decline(uuid, text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.set_access_requests_open(boolean)', 'EXECUTE'),
  'visitors can only sign up and ask whether requests are open');
select ar_test.expect(
  not has_function_privilege('authenticated', 'public.auth_account_put_password(text, text, boolean)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.auth_account_put_password(text, text, boolean)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.staff_account_set_password(text, text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.link_staff_for_user(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.account_email_verified(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.access_request_clean(text, text, text, text, text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.access_request_room()', 'EXECUTE')
  and not has_function_privilege('public', 'public.access_request_approve(uuid, public.staff_role, public.department[], uuid[])', 'EXECUTE'),
  'internal functions are closed to every API role');

-- Self-registration: input checks -------------------------------------------
select ar_test.expect((select requests_open from public.access_settings), 'the latest update opens requests');
update public.access_settings set requests_open = false;
select ar_test.as_anon();
select ar_test.expect(not public.access_requests_open(), 'requests are closed');
select ar_test.expect_error($$select public.access_request_sign_up('early@example.test', 'a-long-password', 'X', '09123456789')$$, 'nobody can ask before an owner opens requests', 'access_request:closed');
reset role;
update public.access_settings set requests_open = true;
select ar_test.as_anon();
select ar_test.expect_error($$select public.access_request_sign_up('not-an-email', 'a-long-password', 'X', '09123456789')$$, 'bad email', 'access_request:email');
select ar_test.expect_error(format($$select public.access_request_sign_up(%L, 'a-long-password', 'X', '09123456789')$$, repeat('a', 250) || '@x.test'), 'long email', 'access_request:email');
select ar_test.expect_error($$select public.access_request_sign_up('a@example.test', 'nine-char', 'X', '09123456789')$$, 'short password', 'access_request:password_short');
select ar_test.expect_error($$select public.access_request_sign_up('a@example.test', repeat('x', 73), 'X', '09123456789')$$, 'long password', 'access_request:password_long');
select ar_test.expect_error($$select public.access_request_sign_up('a@example.test', 'a-long-password', '  ', '09123456789')$$, 'no name', 'access_request:name');
select ar_test.expect_error($$select public.access_request_sign_up('a@example.test', 'a-long-password', 'X', '12')$$, 'bad phone', 'access_request:phone');
select ar_test.expect_error($$select public.access_request_sign_up('a@example.test', 'a-long-password', 'X', '09123456789', repeat('c', 161))$$, 'long company', 'access_request:too_long');
select ar_test.expect_error($$select public.access_request_sign_up('a@example.test', 'a-long-password', 'X', '09123456789', null, repeat('t', 121))$$, 'long title', 'access_request:too_long');
select ar_test.expect_error($$select public.access_request_sign_up('a@example.test', 'a-long-password', 'X', '09123456789', null, null, repeat('n', 1001))$$, 'long note', 'access_request:too_long');
select ar_test.expect_error($$select public.access_request_sign_up('a@example.test', 'a-long-password', repeat('n', 121), '09123456789')$$, 'long name', 'access_request:too_long');
select ar_test.expect_error($$select count(*) from public.access_requests$$, 'visitors read nothing');
select ar_test.expect_error($$select public.access_request_save('X', '09123456789')$$, 'visitors cannot save a profile');
select ar_test.as_service();
select ar_test.expect((select count(*) from auth.users) = 3, 'rejected sign-ups create nothing');

-- Self-registration: a new address ------------------------------------------
select ar_test.as_anon();
select public.access_request_sign_up(' Outsider@Example.test ', 'a-long-password', ' Sara  Ahmadi ', '۰۹۱۲ ۳۴۵-۶۷۸۹', 'Acme', 'Buyer', 'We exhibit every year');
select ar_test.as_service();
select ar_test.expect(
  (select encrypted_password = extensions.crypt('a-long-password', encrypted_password)
          and email_confirmed_at is not null
          and raw_app_meta_data ->> 'provider' = 'email'
          and raw_app_meta_data ->> 'self_registered' = 'true'
          and not raw_app_meta_data ? 'must_change_password'
          and not raw_app_meta_data ? 'staff_issued'
   from auth.users where email = 'outsider@example.test'),
  'self-registration makes a usable account, marked self-registered, with no forced password change');
select ar_test.expect(
  (select identity_data ->> 'email_verified' = 'false' from auth.identities i join auth.users u on u.id = i.user_id
   where u.email = 'outsider@example.test' and i.provider = 'email'),
  'the email identity is marked unverified');
select ar_test.expect(
  (select state = 'pending' and method = 'email' and not email_verified and full_name = 'Sara Ahmadi'
          and phone = '09123456789' and company = 'Acme' and job_title = 'Buyer'
   from public.access_requests where email = 'outsider@example.test'),
  'the request waits, flagged as an unverified email, with tidy fields');
select ar_test.expect((select count(*) from public.access_request_signups) = 1, 'the attempt is counted');

select ar_test.as_user((select id from auth.users where email = 'outsider@example.test'));
select ar_test.expect(not public.password_change_pending(), 'no forced password change');
select ar_test.as_service();

-- Self-registration: an existing address gets the same answer, and nothing happens.
select ar_test.as_anon();
select public.access_request_sign_up('owner@example.test', 'take-over-pass', 'Mallory', '09120000000');
select public.access_request_sign_up('OUTSIDER@example.test', 'other-password', 'Mallory', '09120000000');
select ar_test.as_service();
select ar_test.expect((select count(*) from auth.users) = 4, 'no account for an existing address');
select ar_test.expect((select count(*) from public.access_requests) = 1, 'no request for an existing address');
select ar_test.expect(
  (select encrypted_password = extensions.crypt('a-long-password', encrypted_password) from auth.users where email = 'outsider@example.test')
  and (select encrypted_password is null from auth.users where email = 'owner@example.test'),
  'existing passwords are untouched');

-- Self-registration with an invited colleague's email is never linked.
select ar_test.as_anon();
select ar_test.sign_up('invited@example.test', 'Maybe Invited');
select ar_test.as_service();
select ar_test.expect(
  (select status = 'invited' and user_id is null from public.staff_members where email = 'invited@example.test'),
  'a self-registered account does not take over an invite');
select ar_test.expect(
  (select state = 'pending' and not email_verified from public.access_requests where email = 'invited@example.test'),
  'it waits for an admin instead');

-- What a signed-in outsider can do --------------------------------------------
select ar_test.as_user((select id from auth.users where email = 'outsider@example.test'));
select ar_test.expect((select count(*) from public.access_requests) = 1, 'outsider sees only their own request');
select ar_test.expect((select count(*) from public.staff_members) = 0, 'outsider sees no staff');
select ar_test.expect((select count(*) from public.access_settings) = 0, 'outsider sees no settings');
select ar_test.expect((select count(*) from public.teams) = 0, 'outsider sees no teams');
select ar_test.expect_error($$insert into public.companies (name_fa) values ('x')$$, 'outsider writes nothing');
select ar_test.expect_error(
  $$insert into public.access_requests (user_id, email, method, full_name, phone) values (auth.uid(), 'x@example.test', 'google', 'X', '09123456789')$$,
  'no direct insert');
select ar_test.expect_error($$update public.access_requests set state = 'approved'$$, 'cannot approve themselves');
select ar_test.expect_error($$update public.access_requests set email_verified = true$$, 'cannot mark themselves verified');
select ar_test.expect_error($$delete from public.access_requests$$, 'cannot delete');
select ar_test.expect_error($$select public.access_request_approve((select id from public.access_requests limit 1), 'member')$$, 'cannot call approve', 'Only admins');
select ar_test.expect_error($$select public.access_request_decline((select id from public.access_requests limit 1))$$, 'cannot call decline', 'Only admins');
select ar_test.expect_error($$select public.set_access_requests_open(false)$$, 'cannot close requests', 'Only an owner');
-- Edits their profile while it waits; state, email and method stay.
select ar_test.expect(
  (select full_name = 'Sara A.' and phone = '+989123456789' and company is null and state = 'pending' and method = 'email' and not email_verified
   from public.access_request_save('Sara A.', '+98 912 345 6789', '', 'Buyer', 'Updated')),
  'profile edits while waiting');
select ar_test.expect_error($$select public.access_request_save('', '09123456789')$$, 'name stays required', 'access_request:name');
select ar_test.as_service();
select ar_test.expect((select count(*) from public.access_requests where email = 'outsider@example.test') = 1, 'still one request');

-- Google and Apple ------------------------------------------------------------
-- The sign-in service creates the account, adds the identity, then confirms
-- the email (as Supabase Auth does).
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-0000000000d1', 'guest@gmail.test', '{"provider":"google","providers":["google"]}', '{"full_name":"Guest Person"}'),
  ('10000000-0000-0000-0000-0000000000d2', 'colleague@example.test', '{"provider":"google","providers":["google"]}', '{"full_name":"Colleague From Google"}'),
  ('10000000-0000-0000-0000-0000000000d3', 'unchecked@example.test', '{"provider":"apple","providers":["apple"]}', '{}'),
  ('10000000-0000-0000-0000-0000000000d4', 'later@icloud.test', '{"provider":"apple","providers":["apple"]}', '{}');
insert into auth.identities (user_id, provider_id, provider, identity_data) values
  ('10000000-0000-0000-0000-0000000000d1', 'g-d1', 'google', '{"email":"guest@gmail.test","email_verified":true}'),
  ('10000000-0000-0000-0000-0000000000d2', 'g-d2', 'google', '{"email":"colleague@example.test","email_verified":true}'),
  ('10000000-0000-0000-0000-0000000000d3', 'a-d3', 'apple', '{"email":"unchecked@example.test","email_verified":false}'),
  ('10000000-0000-0000-0000-0000000000d4', 'a-d4', 'apple', '{"email":"later@icloud.test","email_verified":"true"}');
update auth.users set email_confirmed_at = now() where id::text like '10000000-0000-0000-0000-0000000000d%';

select ar_test.expect(
  (select status = 'active' and user_id = '10000000-0000-0000-0000-0000000000d2' and display_name = 'Colleague From Google'
   from public.staff_members where email = 'colleague@example.test'),
  'an invited colleague signing in with a verified Google email is linked and active');
select ar_test.expect(
  (select status = 'invited' and user_id is null from public.staff_members where email = 'unchecked@example.test'),
  'an unverified provider email is not linked, even when confirmed');
select ar_test.expect((select count(*) from public.access_requests) = 2, 'linking makes no request');

select ar_test.as_user('10000000-0000-0000-0000-0000000000d1');
select ar_test.expect(
  (select method = 'google' and email_verified and email = 'guest@gmail.test' and state = 'pending'
   from public.access_request_save('Guest Person', '09350000000', 'Guest Co', null, 'Visiting partner')),
  'Google outsider files a verified request');
select ar_test.expect((select count(*) from public.access_requests) = 1, 'and sees only it');
select ar_test.expect(
  (select note is null from public.access_request_save('Guest Person', '09350000000', 'Guest Co')),
  'a second save edits the same request');

select ar_test.as_user('10000000-0000-0000-0000-0000000000d3');
select ar_test.expect(
  (select method = 'apple' and not email_verified from public.access_request_save('Unchecked', '09350000001')),
  'unverified Apple email is flagged');

select ar_test.as_user('10000000-0000-0000-0000-0000000000d2');
select ar_test.expect_error($$select public.access_request_save('Me', '09350000002')$$, 'staff do not file requests', 'access_request:staff');

-- Apple user files a request, then an admin adds them: the invite links the
-- account and settles the request.
select ar_test.as_user('10000000-0000-0000-0000-0000000000d4');
select public.access_request_save('Later Person', '09350000003');
select ar_test.as_user('10000000-0000-0000-0000-0000000000c2');
insert into public.staff_members (email, role) values ('later@icloud.test', 'member');
select ar_test.as_service();
select ar_test.expect(
  (select status = 'active' and user_id = '10000000-0000-0000-0000-0000000000d4' from public.staff_members where email = 'later@icloud.test'),
  'adding a colleague who already signed in with Apple links them');
select ar_test.expect(
  (select state = 'approved' and decided_by = '00000000-0000-0000-0000-0000000000c2' and staff_id is not null
   from public.access_requests where email = 'later@icloud.test'),
  'their waiting request is settled by the invite');

-- Who decides -------------------------------------------------------------------
select ar_test.as_user('10000000-0000-0000-0000-0000000000c3');
select ar_test.expect((select count(*) from public.access_requests) = 0, 'members cannot list requests');
select ar_test.expect_error(
  $$select public.access_request_approve((select id from public.access_requests limit 1), 'member')$$,
  'members cannot approve', 'Only admins');

select ar_test.as_user('10000000-0000-0000-0000-0000000000c2');
select ar_test.expect((select count(*) from public.access_requests) = 5, 'admins list every request');
select ar_test.expect_error(
  $$select public.access_request_approve((select id from public.access_requests where email = 'outsider@example.test'), 'owner')$$,
  'an admin cannot make an owner', 'Only an owner');
select public.access_request_approve(
  (select id from public.access_requests where email = 'outsider@example.test'),
  'member', '{sales}', '{40000000-0000-0000-0000-0000000000c1}');
select ar_test.expect(
  (select s.status = 'active' and s.role = 'member' and s.departments = '{sales}' and s.display_name = 'Sara A.'
          and s.phone = '+989123456789' and s.invited_by = '00000000-0000-0000-0000-0000000000c2'
          and s.user_id = (select user_id from public.access_requests where email = 'outsider@example.test')
   from public.staff_members s where s.email = 'outsider@example.test'),
  'approval creates an active staff record with the chosen role and departments');
select ar_test.expect(
  (select (select id from public.staff_members where email = 'outsider@example.test') = any (member_ids)
   from public.teams where id = '40000000-0000-0000-0000-0000000000c1'),
  'and puts them on the chosen team');
select ar_test.expect(
  (select state = 'approved' and decided_by = '00000000-0000-0000-0000-0000000000c2' and decided_at is not null
   from public.access_requests where email = 'outsider@example.test'),
  'the request records who approved and when');
select ar_test.expect_error(
  $$select public.access_request_approve((select id from public.access_requests where email = 'outsider@example.test'), 'member')$$,
  'no second approval', 'access_request:decided');

select public.access_request_decline((select id from public.access_requests where email = 'guest@gmail.test'), '  Not working with us this year ');
select ar_test.expect_error(
  $$select public.access_request_decline((select id from public.access_requests where email = 'guest@gmail.test'))$$,
  'no second decline', 'access_request:decided');
select ar_test.expect_error(
  format($$select public.access_request_decline((select id from public.access_requests where email = 'unchecked@example.test'), %L)$$, repeat('r', 501)),
  'reason is capped', 'access_request:too_long');

-- A self-registered request for an invited colleague's email is refused even
-- for an admin: nobody has checked the address, so approving could hand the
-- colleague's record to someone else. Same for an unverified provider email.
select ar_test.expect_error(
  $$select public.access_request_approve((select id from public.access_requests where email = 'invited@example.test'), 'viewer')$$,
  'an unchecked email is not approved onto an invite', 'access_request:unverified_invite');
select ar_test.expect_error(
  $$select public.access_request_approve((select id from public.access_requests where email = 'unchecked@example.test'), 'viewer')$$,
  'nor is an unverified Apple email', 'access_request:unverified_invite');
select ar_test.as_service();
select ar_test.expect(
  (select status = 'invited' and user_id is null from public.staff_members where email = 'invited@example.test'),
  'the invite stays unlinked');

-- A self-made password account that Google later joined is not approved:
-- the person who typed the password and the owner of the Google account may
-- be two people.
select ar_test.as_anon();
select ar_test.sign_up('shared@gmail.test', 'Whoever Came First');
select ar_test.as_service();
insert into auth.identities (user_id, provider_id, provider, identity_data)
select id, 'g-shared', 'google', '{"email":"shared@gmail.test","email_verified":true}'
from auth.users where email = 'shared@gmail.test';
select ar_test.expect(
  not public.account_email_verified((select id from auth.users where email = 'shared@gmail.test')),
  'a joined Google identity does not make a self-registered account trusted');
select ar_test.as_user('10000000-0000-0000-0000-0000000000c2');
select ar_test.expect_error(
  $$select public.access_request_approve((select id from public.access_requests where email = 'shared@gmail.test'), 'member')$$,
  'an account with two ways in is not approved', 'access_request:two_sign_ins');
select public.access_request_decline((select id from public.access_requests where email = 'shared@gmail.test'), 'Two sign-ins');
select ar_test.as_service();

select ar_test.expect(
  (select count(*) from public.audit_log
   where table_name = 'access_requests' and action = 'update'
     and actor_id = '00000000-0000-0000-0000-0000000000c2'
     and changes -> 'state' ->> 'to' in ('approved', 'declined')) = 4,
  'every approval and decline is in the change history with who (three decisions and the invite that settled one)');

-- The approved person is in; the declined one sees why.
select ar_test.as_user((select id from auth.users where email = 'outsider@example.test'));
select ar_test.expect(public.is_staff(), 'approved account is staff');
select ar_test.as_user('10000000-0000-0000-0000-0000000000d1');
select ar_test.expect(
  (select state = 'declined' and decline_reason = 'Not working with us this year' from public.access_requests),
  'declined person reads the reason');
select ar_test.expect(not public.is_staff(), 'declined account is not staff');
select ar_test.expect_error($$select public.access_request_save('Guest', '09350000000')$$, 'no edits after a decision', 'access_request:decided');

-- A starting password for an invite replaces an unverified account ----------------
-- Someone self-registers a colleague's address before the admin invites them.
-- When the admin hands out the starting password, that account (and whoever
-- holds its session) is removed, and the colleague gets a fresh one.
select ar_test.as_anon();
select ar_test.sign_up('newhire@example.test', 'Not The Hire');
select ar_test.as_service();
create temp table squatter as select id from auth.users where email = 'newhire@example.test';
select ar_test.as_user('10000000-0000-0000-0000-0000000000c2');
insert into public.staff_members (id, email, role) values ('00000000-0000-0000-0000-0000000000c7', 'newhire@example.test', 'member');
select ar_test.as_service();
select ar_test.expect(
  (select user_id is null and status = 'invited' from public.staff_members where id = '00000000-0000-0000-0000-0000000000c7'),
  'the invite does not link the self-registered account');
select ar_test.as_user('10000000-0000-0000-0000-0000000000c2');
select public.staff_set_password('00000000-0000-0000-0000-0000000000c7', 'start-pass-1');
select ar_test.as_service();
select ar_test.expect(not exists (select 1 from auth.users where id = (select id from squatter)), 'the unverified account is gone');
select ar_test.expect(not exists (select 1 from public.access_requests where email = 'newhire@example.test'), 'with its request');
select ar_test.expect(
  (select s.status = 'active' and s.user_id = u.id and u.raw_app_meta_data ->> 'staff_issued' = 'true'
          and u.raw_app_meta_data ? 'must_change_password'
          and u.encrypted_password = extensions.crypt('start-pass-1', u.encrypted_password)
   from public.staff_members s join auth.users u on u.id = s.user_id where s.id = '00000000-0000-0000-0000-0000000000c7'),
  'the colleague gets a fresh, linked account with the starting password');
-- An approved self-registered colleague keeps their account when reset.
select ar_test.as_user('10000000-0000-0000-0000-0000000000c1');
select public.staff_set_password((select id from public.staff_members where email = 'outsider@example.test'), 'reset-pass-1');
select ar_test.as_service();
select ar_test.expect(
  (select s.user_id = u.id from public.staff_members s join auth.users u on lower(u.email) = s.email where s.email = 'outsider@example.test'),
  'a linked account is reused');

-- The owner's switch --------------------------------------------------------------
select ar_test.as_user('10000000-0000-0000-0000-0000000000c2');
select ar_test.expect((select count(*) from public.access_settings) = 1, 'staff read the setting');
select ar_test.expect_error($$select public.set_access_requests_open(false)$$, 'admins cannot close requests', 'Only an owner');
select ar_test.as_user('10000000-0000-0000-0000-0000000000c1');
select ar_test.expect(public.set_access_requests_open(false) = false, 'owner closes requests');
select ar_test.as_anon();
select ar_test.expect(not public.access_requests_open(), 'visitors see requests are closed');
select ar_test.expect_error($$select ar_test.sign_up('closed@example.test')$$, 'sign-up refused when closed', 'access_request:closed');
select ar_test.as_service();
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values
  ('10000000-0000-0000-0000-0000000000e1', 'late@gmail.test', now(), '{"provider":"google","providers":["google"]}');
select ar_test.as_user('10000000-0000-0000-0000-0000000000e1');
select ar_test.expect_error($$select public.access_request_save('Late', '09350000009')$$, 'new requests refused when closed', 'access_request:closed');
select ar_test.as_user('10000000-0000-0000-0000-0000000000d3');
select ar_test.expect(
  (select full_name = 'Still Waiting' from public.access_request_save('Still Waiting', '09350000001')),
  'a waiting request can still be edited');
select ar_test.as_user('10000000-0000-0000-0000-0000000000c1');
select public.set_access_requests_open(true);
select ar_test.as_service();
select ar_test.expect(
  (select count(*) from public.audit_log where table_name = 'access_settings' and actor_id = '00000000-0000-0000-0000-0000000000c1') = 2,
  'the switch is in the change history');

-- Throttles ---------------------------------------------------------------------
-- 20 self-registrations an hour. Older attempts do not count and are pruned.
insert into public.access_request_signups (at)
select now() - interval '5 minutes' from generate_series(1, 19 - (select count(*) from public.access_request_signups where at > now() - interval '1 hour'));
insert into public.access_request_signups (at) select now() - interval '2 hours' from generate_series(1, 5);
insert into public.access_request_signups (at) values (now() - interval '2 days');
select ar_test.as_anon();
select ar_test.sign_up('twentieth@example.test');
select ar_test.as_service();
select ar_test.expect(exists (select 1 from public.access_requests where email = 'twentieth@example.test'), 'the twentieth in an hour is accepted');
select ar_test.expect(not exists (select 1 from public.access_request_signups where at < now() - interval '1 day'), 'old attempts are pruned');
select ar_test.as_anon();
select ar_test.expect_error($$select ar_test.sign_up('hour@example.test')$$, 'hourly cap', 'access_request:later');
select ar_test.expect_error($$select ar_test.sign_up('owner@example.test')$$, 'same answer for an existing email', 'access_request:later');
select ar_test.as_service();
select ar_test.expect(not exists (select 1 from auth.users where email = 'hour@example.test'), 'nothing created over the cap');
delete from public.access_request_signups;

-- 200 waiting requests in total, for every way in.
insert into auth.users (id, email, email_confirmed_at)
select ('20000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, 'wait' || n || '@example.test', now()
from generate_series(1, 200 - (select count(*) from public.access_requests where state = 'pending')) as n;
insert into public.access_requests (user_id, email, method, full_name, phone)
select id, email, 'email', 'Waiting', '09123456789' from auth.users where email like 'wait%@example.test';
select ar_test.expect((select count(*) from public.access_requests where state = 'pending') = 200, '200 waiting');
select ar_test.as_anon();
select ar_test.expect_error($$select ar_test.sign_up('full@example.test')$$, 'pending cap on sign-up', 'access_request:later');
select ar_test.as_user('10000000-0000-0000-0000-0000000000e1');
select ar_test.expect_error($$select public.access_request_save('Late', '09350000009')$$, 'pending cap on Google requests', 'access_request:later');
select ar_test.as_service();

rollback;
