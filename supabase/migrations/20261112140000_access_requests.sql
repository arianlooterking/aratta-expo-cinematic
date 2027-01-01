-- Access requests: people outside the company sign in with Google or Apple,
-- or create an email and password account, and ask for access. Owners and
-- admins approve them with a role, departments and teams, or decline.
--
-- Google and Apple also link a colleague an admin already added, but only when
-- the provider has verified the email address. A self-made email and password
-- account is never linked by itself, because nobody has checked the address.

-- ---------------------------------------------------------------------------
-- Whose email address can be trusted
-- ---------------------------------------------------------------------------
-- True when someone vouches for the account's email:
-- - an owner or admin handed out its password (staff_issued),
-- - it was first created with Google or Apple and that provider says the email
--   is verified (the sign-in service also confirms unverified provider emails
--   when email confirmation is off, so the identity itself is checked), or
-- - it was created directly in SQL with no provider recorded (the first owner).
-- Self-registered accounts, and email sign-ups nobody issued, are never trusted.
create or replace function public.account_email_verified(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select u.email is not null
      and u.email_confirmed_at is not null
      and coalesce(u.raw_app_meta_data ->> 'self_registered', '') <> 'true'
      and (
        not coalesce(u.raw_app_meta_data, '{}'::jsonb) ? 'provider'
        or coalesce(u.raw_app_meta_data ->> 'staff_issued', '') = 'true'
        or (
          u.raw_app_meta_data ->> 'provider' in ('google', 'apple')
          and exists (
            select 1
            from auth.identities i
            where i.user_id = u.id
              and i.provider = u.raw_app_meta_data ->> 'provider'
              and lower(i.identity_data ->> 'email') = lower(u.email)
              and lower(coalesce(i.identity_data ->> 'email_verified', '')) = 'true'
          )
        )
      )
    from auth.users u
    where u.id = p_user
  ), false);
$$;

revoke execute on function public.account_email_verified(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- The owner's switch: are new requests accepted?
-- ---------------------------------------------------------------------------
-- Starts closed: nobody outside the team can ask for access until an owner
-- turns it on in the portal. Google and Apple sign-in work for invited
-- colleagues either way.
create table public.access_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  requests_open boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.access_settings default values;

create trigger access_settings_touch
before update on public.access_settings
for each row execute function public.touch_updated_at();

create trigger access_settings_audit
after update on public.access_settings
for each row execute function public.audit_row();

revoke all on public.access_settings from public, anon, authenticated, service_role;
grant select on public.access_settings to authenticated;
alter table public.access_settings enable row level security;
create policy access_settings_select on public.access_settings
  for select to authenticated using (public.is_staff());

-- Read by the sign-in and request pages before anyone has signed in.
create or replace function public.access_requests_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select requests_open from public.access_settings limit 1), false);
$$;

revoke execute on function public.access_requests_open() from public, anon, authenticated, service_role;
grant execute on function public.access_requests_open() to anon, authenticated;

create or replace function public.set_access_requests_open(p_open boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_role('owner') then
    raise exception 'Only an owner can open or close access requests' using errcode = '42501';
  end if;
  if p_open is null then
    raise exception 'Choose open or closed';
  end if;
  update public.access_settings set requests_open = p_open;
  return p_open;
end;
$$;

revoke execute on function public.set_access_requests_open(boolean) from public, anon, authenticated, service_role;
grant execute on function public.set_access_requests_open(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Requests
-- ---------------------------------------------------------------------------
create table public.access_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text not null check (length(email) between 3 and 254),
  -- How the account was made. "email" means the address was never checked.
  method text not null check (method in ('google', 'apple', 'email')),
  email_verified boolean not null default false,
  full_name text not null check (length(full_name) between 1 and 120),
  phone text not null check (length(phone) between 7 and 16),
  company text check (length(company) <= 160),
  job_title text check (length(job_title) <= 120),
  note text check (length(note) <= 1000),
  state text not null default 'pending' check (state in ('pending', 'approved', 'declined')),
  decline_reason text check (length(decline_reason) <= 500),
  staff_id uuid references public.staff_members (id) on delete set null,
  decided_by uuid references public.staff_members (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index access_requests_state_idx on public.access_requests (state, created_at desc);
create index access_requests_email_idx on public.access_requests (lower(email));

create trigger access_requests_touch
before update on public.access_requests
for each row execute function public.touch_updated_at();

-- Each approval and decline lands in the change history with who and when.
-- Only decisions are logged: the requester's own edits are not staff changes.
create trigger access_requests_audit
after update of state on public.access_requests
for each row execute function public.audit_row();

-- Signed-in people read only their own request; owners and admins read all.
-- Every write goes through the functions below.
revoke all on public.access_requests from public, anon, authenticated, service_role;
grant select on public.access_requests to authenticated;
alter table public.access_requests enable row level security;
create policy access_requests_select on public.access_requests
  for select to authenticated
  using (user_id = auth.uid() or public.has_role('admin'));

-- One row per email and password self-registration attempt, for the hourly cap.
create table public.access_request_signups (
  id bigint generated always as identity primary key,
  at timestamptz not null default now()
);

create index access_request_signups_at_idx on public.access_request_signups (at);

revoke all on public.access_request_signups from public, anon, authenticated, service_role;
alter table public.access_request_signups enable row level security;

-- Trims and checks the profile fields of a request. Raises a short code the
-- screens translate (access_request:<code>).
create or replace function public.access_request_clean(
  p_full_name text,
  p_phone text,
  p_company text,
  p_job_title text,
  p_note text
)
returns table (full_name text, phone text, company text, job_title text, note text)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(regexp_replace(coalesce(p_full_name, ''), '\s+', ' ', 'g')), '');
  v_phone text := regexp_replace(
    translate(coalesce(p_phone, ''), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'),
    '[[:space:]().-]', '', 'g'
  );
  v_company text := nullif(btrim(coalesce(p_company, '')), '');
  v_title text := nullif(btrim(coalesce(p_job_title, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_name is null then
    raise exception 'access_request:name';
  end if;
  if v_phone !~ '^\+?[0-9]{7,15}$' then
    raise exception 'access_request:phone';
  end if;
  if length(v_name) > 120 or length(v_company) > 160 or length(v_title) > 120 or length(v_note) > 1000 then
    raise exception 'access_request:too_long';
  end if;
  return query select v_name, v_phone, v_company, v_title, v_note;
end;
$$;

revoke execute on function public.access_request_clean(text, text, text, text, text) from public, anon, authenticated, service_role;

-- How many requests may wait at once, across every way in.
create or replace function public.access_request_room()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- One at a time, so two requests cannot both take the last place.
  perform pg_advisory_xact_lock(hashtext('public.access_requests'));
  if (select count(*) from public.access_requests where state = 'pending') >= 200 then
    raise exception 'access_request:later';
  end if;
end;
$$;

revoke execute on function public.access_request_room() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Sign-in accounts: one function for handed-out and self-made passwords
-- ---------------------------------------------------------------------------
-- p_handed_out = true: an owner or admin gives a colleague a starting password
-- (staff_account_set_password). It must be changed at first sign-in, and an
-- existing account for the address gets the new password.
-- p_handed_out = false: someone registers themselves. Only a new address is
-- accepted, and the account is marked self_registered so it is never linked
-- to a colleague's staff record without an admin.
create or replace function public.auth_account_put_password(p_email text, p_password text, p_handed_out boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_user uuid;
  v_hash text;
  v_meta jsonb;
  v_marks jsonb;
begin
  if v_email is null or position('@' in v_email) < 2 then
    raise exception 'A valid email is required';
  end if;
  -- bcrypt reads at most 72 bytes.
  if p_password is null or length(p_password) < 8 or octet_length(p_password) > 72 then
    raise exception 'Password must be 8 to 72 characters';
  end if;

  v_hash := extensions.crypt(p_password, extensions.gen_salt('bf', 10));
  v_marks := case
    when p_handed_out then jsonb_build_object(
      -- Remembers which password was handed out, so the flag only clears
      -- once the person has really chosen another one.
      'must_change_password', md5(v_hash),
      'staff_issued', true
    )
    else jsonb_build_object('self_registered', true)
  end;

  select u.id, coalesce(u.raw_app_meta_data, '{}'::jsonb) into v_user, v_meta
  from auth.users u
  where lower(u.email) = v_email and u.is_sso_user is not true
  limit 1;

  if v_user is not null and not p_handed_out then
    raise exception 'An account already exists for this email';
  end if;

  -- An account nobody vouched for (a self-registration, an email sign-up, a
  -- provider email that was never verified) is not handed to the colleague:
  -- whoever made it may still be signed in. It is removed, with any access
  -- request it made, and a fresh account is created below.
  if v_user is not null
     and not public.account_email_verified(v_user)
     and not exists (select 1 from public.staff_members s where s.user_id = v_user) then
    delete from auth.users where id = v_user;
    v_user := null;
  end if;

  if v_user is null then
    v_user := gen_random_uuid();
    -- Naming email_confirmed_at here runs the trigger that links the account
    -- to its staff record, when account_email_verified allows it.
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    )
    values (
      '00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
      v_email, v_hash, now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')) || v_marks,
      '{}'::jsonb, now(), now(), '', '', '', ''
    );
  else
    if not coalesce(v_meta -> 'providers', '[]'::jsonb) ? 'email' then
      v_meta := jsonb_set(v_meta, '{providers}', coalesce(v_meta -> 'providers', '[]'::jsonb) || '"email"'::jsonb);
    end if;
    if not v_meta ? 'provider' then
      v_meta := v_meta || jsonb_build_object('provider', 'email');
    end if;
    update auth.users
    set encrypted_password = v_hash,
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        raw_app_meta_data = v_meta || v_marks,
        updated_at = now()
    where id = v_user;
  end if;

  if not exists (select 1 from auth.identities i where i.user_id = v_user and i.provider = 'email') then
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
    values (
      gen_random_uuid(), v_user, v_user::text, 'email',
      jsonb_build_object('sub', v_user::text, 'email', v_email, 'email_verified', p_handed_out, 'phone_verified', false),
      now(), now()
    );
  end if;

  return v_user;
end;
$$;

revoke execute on function public.auth_account_put_password(text, text, boolean) from public, anon, authenticated, service_role;

-- Same name and use as before: admins reach it through staff_set_password,
-- and the first owner is created by running it once in the SQL editor.
create or replace function public.staff_account_set_password(p_email text, p_password text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.auth_account_put_password(p_email, p_password, true);
end;
$$;

revoke execute on function public.staff_account_set_password(text, text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Linking an account to its staff record: one path for every way in
-- ---------------------------------------------------------------------------
create or replace function public.link_staff_for_user(p_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_meta jsonb;
  v_staff uuid;
begin
  if p_user is null or not public.account_email_verified(p_user) then
    return null;
  end if;
  if exists (select 1 from public.staff_members where user_id = p_user) then
    return null;
  end if;

  select u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb) into v_email, v_meta
  from auth.users u
  where u.id = p_user;

  update public.staff_members s
  set user_id = p_user,
      status = case when s.status = 'invited' then 'active'::public.staff_status else s.status end,
      display_name = coalesce(s.display_name, v_meta ->> 'full_name', v_meta ->> 'name'),
      avatar_url = coalesce(s.avatar_url, v_meta ->> 'avatar_url')
  where lower(s.email) = lower(v_email)
    and s.user_id is null
  returning s.id into v_staff;

  -- A request they made before the invite is settled by it.
  if v_staff is not null then
    update public.access_requests
    set state = 'approved', staff_id = v_staff, decided_at = now(), decided_by = public.current_staff_id()
    where user_id = p_user and state = 'pending';
  end if;
  return v_staff;
end;
$$;

revoke execute on function public.link_staff_for_user(uuid) from public, anon, authenticated, service_role;

-- The sign-in service creates or confirms an account.
create or replace function public.link_staff_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.link_staff_for_user(new.id);
  return new;
end;
$$;

revoke execute on function public.link_staff_account() from public, anon, authenticated, service_role;

-- An admin adds a colleague who already signed in with Google or Apple.
create or replace function public.staff_link_existing_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is null then
    perform public.link_staff_for_user(u.id)
    from auth.users u
    where lower(u.email) = lower(new.email) and u.is_sso_user is not true;
  end if;
  return null;
end;
$$;

revoke execute on function public.staff_link_existing_account() from public, anon, authenticated, service_role;

create trigger staff_members_link_account
after insert or update of email on public.staff_members
for each row execute function public.staff_link_existing_account();

-- ---------------------------------------------------------------------------
-- Asking for access
-- ---------------------------------------------------------------------------
-- Email and password self-registration, called before anyone is signed in.
-- The hosted project sends no confirmation emails, so the account is usable
-- at once but marked unverified. The answer is the same whether or not the
-- email already has an account; for an existing one nothing happens.
create or replace function public.access_request_sign_up(
  p_email text,
  p_password text,
  p_full_name text,
  p_phone text,
  p_company text default null,
  p_job_title text default null,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_clean record;
  v_user uuid;
begin
  if length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'access_request:email';
  end if;
  if p_password is null or length(p_password) < 10 then
    raise exception 'access_request:password_short';
  end if;
  if octet_length(p_password) > 72 then
    raise exception 'access_request:password_long';
  end if;
  select * into v_clean from public.access_request_clean(p_full_name, p_phone, p_company, p_job_title, p_note);

  if not public.access_requests_open() then
    raise exception 'access_request:closed';
  end if;

  -- Throttle: 20 self-registrations an hour and 200 waiting requests.
  perform public.access_request_room();
  delete from public.access_request_signups where at < now() - interval '1 day';
  if (select count(*) from public.access_request_signups where at > now() - interval '1 hour') >= 20 then
    raise exception 'access_request:later';
  end if;
  insert into public.access_request_signups default values;

  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    -- Same work as a new account, so the answer takes as long.
    perform extensions.crypt(p_password, extensions.gen_salt('bf', 10));
    return;
  end if;

  v_user := public.auth_account_put_password(v_email, p_password, false);
  insert into public.access_requests (user_id, email, method, email_verified, full_name, phone, company, job_title, note)
  values (v_user, v_email, 'email', false, v_clean.full_name, v_clean.phone, v_clean.company, v_clean.job_title, v_clean.note);
end;
$$;

revoke execute on function public.access_request_sign_up(text, text, text, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.access_request_sign_up(text, text, text, text, text, text, text) to anon;

-- The profile step after a first Google or Apple sign-in, and later edits
-- while the request waits. The state, email and sign-in method are never
-- taken from the caller.
create or replace function public.access_request_save(
  p_full_name text,
  p_phone text,
  p_company text default null,
  p_job_title text default null,
  p_note text default null
)
returns public.access_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_clean record;
  v_existing public.access_requests;
  v_account auth.users;
  v_method text;
  result public.access_requests;
begin
  if v_user is null then
    raise exception 'access_request:sign_in' using errcode = '42501';
  end if;
  if exists (select 1 from public.staff_members where user_id = v_user) then
    raise exception 'access_request:staff';
  end if;
  select * into v_clean from public.access_request_clean(p_full_name, p_phone, p_company, p_job_title, p_note);

  select * into v_existing from public.access_requests where user_id = v_user for update;
  if v_existing.id is not null then
    if v_existing.state <> 'pending' then
      raise exception 'access_request:decided';
    end if;
    update public.access_requests
    set full_name = v_clean.full_name,
        phone = v_clean.phone,
        company = v_clean.company,
        job_title = v_clean.job_title,
        note = v_clean.note
    where id = v_existing.id
    returning * into result;
    return result;
  end if;

  if not public.access_requests_open() then
    raise exception 'access_request:closed';
  end if;
  perform public.access_request_room();

  select * into v_account from auth.users where id = v_user;
  if v_account.id is null or v_account.email is null then
    raise exception 'access_request:sign_in' using errcode = '42501';
  end if;
  v_method := case
    when v_account.raw_app_meta_data ->> 'provider' in ('google', 'apple') then v_account.raw_app_meta_data ->> 'provider'
    else 'email'
  end;

  insert into public.access_requests (user_id, email, method, email_verified, full_name, phone, company, job_title, note)
  values (
    v_user, lower(v_account.email), v_method, public.account_email_verified(v_user),
    v_clean.full_name, v_clean.phone, v_clean.company, v_clean.job_title, v_clean.note
  )
  returning * into result;
  return result;
end;
$$;

revoke execute on function public.access_request_save(text, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.access_request_save(text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Deciding
-- ---------------------------------------------------------------------------
-- Approve: creates the staff record, or links the one an admin already made
-- for this email, with the chosen role, departments and teams. Same limits as
-- inviting: owners and admins only, and only an owner hands out owner access
-- or changes an owner's record (guard_staff_change enforces it too).
--
-- Two requests are refused even for an admin, because approving them could
-- hand a colleague's access to someone else:
-- - a self-made password account that Google or Apple later joined (two
--   people may each hold a way in), and
-- - an account with an unchecked email asking for the record of a colleague
--   who was invited with that email.
-- In both cases the admin gives the colleague a starting password instead,
-- which replaces the unchecked account (auth_account_put_password).
create or replace function public.access_request_approve(
  p_request uuid,
  p_role public.staff_role,
  p_departments public.department[] default '{}',
  p_teams uuid[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.staff_members;
  req public.access_requests;
  existing public.staff_members;
  v_staff uuid;
begin
  select * into actor
  from public.staff_members
  where user_id = auth.uid() and status = 'active';
  if actor.id is null or public.role_rank(actor.role) < public.role_rank('admin') then
    raise exception 'Only admins and owners decide access requests' using errcode = '42501';
  end if;

  select * into req from public.access_requests where id = p_request for update;
  if req.id is null then
    raise exception 'Unknown access request';
  end if;
  if req.state = 'approved' then
    raise exception 'access_request:decided';
  end if;
  if p_role is null then
    raise exception 'Choose a role';
  end if;
  if p_role = 'owner' and actor.role <> 'owner' then
    raise exception 'Only an owner can grant owner access';
  end if;
  if exists (select 1 from public.staff_members where user_id = req.user_id) then
    raise exception 'access_request:staff';
  end if;
  if exists (
    select 1
    from auth.users u
    where u.id = req.user_id
      and coalesce(u.raw_app_meta_data ->> 'self_registered', '') = 'true'
      and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider <> 'email')
  ) then
    raise exception 'access_request:two_sign_ins';
  end if;

  select * into existing from public.staff_members where lower(email) = lower(req.email) for update;
  if existing.id is not null then
    if existing.user_id is not null then
      raise exception 'access_request:email_taken';
    end if;
    if not public.account_email_verified(req.user_id) then
      raise exception 'access_request:unverified_invite';
    end if;
    update public.staff_members
    set user_id = req.user_id,
        status = 'active',
        role = p_role,
        departments = coalesce(p_departments, '{}'),
        display_name = coalesce(display_name, req.full_name),
        phone = coalesce(phone, req.phone),
        job_title = coalesce(job_title, req.job_title)
    where id = existing.id
    returning id into v_staff;
  else
    insert into public.staff_members (email, display_name, job_title, phone, role, departments, status, user_id, invited_by)
    values (req.email, req.full_name, req.job_title, req.phone, p_role, coalesce(p_departments, '{}'), 'active', req.user_id, actor.id)
    returning id into v_staff;
  end if;

  if coalesce(cardinality(p_teams), 0) > 0 then
    update public.teams
    set member_ids = member_ids || v_staff
    where id = any (p_teams) and archived_at is null and not (v_staff = any (member_ids));
  end if;

  update public.access_requests
  set state = 'approved', staff_id = v_staff, decided_by = actor.id, decided_at = now(), decline_reason = null
  where id = req.id;
  return v_staff;
end;
$$;

revoke execute on function public.access_request_approve(uuid, public.staff_role, public.department[], uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.access_request_approve(uuid, public.staff_role, public.department[], uuid[]) to authenticated;

create or replace function public.access_request_decline(p_request uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  req public.access_requests;
begin
  if not public.has_role('admin') then
    raise exception 'Only admins and owners decide access requests' using errcode = '42501';
  end if;
  if length(v_reason) > 500 then
    raise exception 'access_request:too_long';
  end if;
  select * into req from public.access_requests where id = p_request for update;
  if req.id is null then
    raise exception 'Unknown access request';
  end if;
  if req.state <> 'pending' then
    raise exception 'access_request:decided';
  end if;
  update public.access_requests
  set state = 'declined', decline_reason = v_reason, decided_by = public.current_staff_id(), decided_at = now()
  where id = req.id;
end;
$$;

revoke execute on function public.access_request_decline(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.access_request_decline(uuid, text) to authenticated;

-- Colleagues invited after they had already signed in with Google or Apple
-- were never linked (the old trigger only ran at sign-in). Link them now,
-- under the same rule as above.
select public.link_staff_for_user(u.id)
from auth.users u
where u.is_sso_user is not true
  and exists (
    select 1 from public.staff_members s
    where s.user_id is null and lower(s.email) = lower(u.email)
  );

-- Live updates: the admins' list and badge, and the requester's status page.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.access_requests, public.access_settings;
  end if;
end;
$$;
