-- Profile pictures, and a notification when someone asks for access.
--
-- - Colleagues, and people waiting for approval, choose a built-in picture or
--   upload a small photo (their Google picture is copied the same way).
-- - Owners and admins get a notification for every new access request.
-- - Asking for access is switched on. An owner can switch it off again in the
--   portal: Team, Requests.

-- ---------------------------------------------------------------------------
-- Photos
-- ---------------------------------------------------------------------------
-- Public to read, so a picture loads fast on every screen; the address holds
-- two ids nobody can guess. The app sends 256 pixel squares, well under the cap.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- May the signed-in account put a file at this address? Only in its own folder,
-- under a plain name, at most ten files, and only as an active colleague or
-- while its access request waits.
create or replace function public.avatar_upload_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and p_name ~ '^[0-9a-f-]{36}/[a-z0-9-]{1,60}\.(webp|jpg|png)$'
    and split_part(p_name, '/', 1) = auth.uid()::text
    and (
      exists (select 1 from public.staff_members s where s.user_id = auth.uid() and s.status = 'active')
      or exists (select 1 from public.access_requests r where r.user_id = auth.uid() and r.state = 'pending')
    )
    and (select count(*) from storage.objects o where o.bucket_id = 'avatars' and o.name like auth.uid()::text || '/%') < 10;
$$;

revoke execute on function public.avatar_upload_allowed(text) from public, anon, authenticated, service_role;
grant execute on function public.avatar_upload_allowed(text) to authenticated;

create policy avatar_files_read on storage.objects
  for select to authenticated using (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text);
create policy avatar_files_upload on storage.objects
  for insert to authenticated with check (bucket_id = 'avatars' and public.avatar_upload_allowed(name));
create policy avatar_files_delete on storage.objects
  for delete to authenticated using (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text);

-- A picture is a built-in one or a file in the caller's own folder.
create or replace function public.avatar_is_mine(p_avatar text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_avatar ~ '^preset:[0-9]{1,2}$'
    or (p_avatar ~ '^avatars/[0-9a-f-]{36}/[a-z0-9-]{1,60}\.(webp|jpg|png)$' and split_part(p_avatar, '/', 2) = auth.uid()::text);
$$;

revoke execute on function public.avatar_is_mine(text) from public, anon, authenticated, service_role;

create or replace function public.set_my_avatar(p_avatar text)
returns public.staff_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.staff_members;
begin
  if p_avatar is not null and not public.avatar_is_mine(p_avatar) then
    raise exception 'Choose one of the avatars or upload a photo';
  end if;
  update public.staff_members
  set avatar_url = p_avatar, last_seen_at = now()
  where user_id = auth.uid() and status = 'active'
  returning * into result;
  if result.id is null then
    raise exception 'No active staff profile for this account';
  end if;
  return result;
end;
$$;

revoke execute on function public.set_my_avatar(text) from public, anon, authenticated, service_role;
grant execute on function public.set_my_avatar(text) to authenticated;

-- ---------------------------------------------------------------------------
-- The picture on an access request
-- ---------------------------------------------------------------------------
alter table public.access_requests add column avatar text check (length(avatar) <= 160);

-- The requester sets it while the request waits. The admins see it next to the
-- name, and approval carries it over to the colleague's profile.
create or replace function public.access_request_set_avatar(p_avatar text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'access_request:sign_in' using errcode = '42501';
  end if;
  if p_avatar is not null and not public.avatar_is_mine(p_avatar) then
    raise exception 'access_request:picture';
  end if;
  update public.access_requests set avatar = p_avatar where user_id = auth.uid() and state = 'pending';
  if not found then
    raise exception 'access_request:decided';
  end if;
end;
$$;

revoke execute on function public.access_request_set_avatar(text) from public, anon, authenticated, service_role;
grant execute on function public.access_request_set_avatar(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Who hears about a request
-- ---------------------------------------------------------------------------
create or replace function public.notify_access_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.state = 'pending' then
    insert into public.notifications (recipient_id, actor_id, kind, title, body, entity_type, entity_id, link)
    select s.id, null, 'access.requested', 'درخواست دسترسی: ' || new.full_name,
           concat_ws(' · ', new.email, new.company, new.job_title), 'access_request', new.id, '/staff/team?tab=requests'
    from public.staff_members s
    where s.status = 'active' and public.role_rank(s.role) >= public.role_rank('admin');
  end if;
  return new;
end;
$$;

create trigger access_requests_notify
after insert on public.access_requests
for each row execute function public.notify_access_request();

-- Once decided, the request leaves every admin's bell, and the picture moves
-- to the new colleague's profile.
create or replace function public.access_request_settled()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.state = old.state then
    return new;
  end if;
  update public.notifications
  set read_at = now()
  where kind = 'access.requested' and entity_id = new.id and read_at is null;
  if new.state = 'approved' and new.avatar is not null then
    update public.staff_members set avatar_url = new.avatar where id = new.staff_id;
  end if;
  return new;
end;
$$;

create trigger access_requests_settled
after update of state on public.access_requests
for each row execute function public.access_request_settled();

-- Only the triggers call these.
revoke execute on function
  public.notify_access_request(),
  public.access_request_settled()
from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Asking for access is on
-- ---------------------------------------------------------------------------
-- Nobody gets in by asking: an owner or admin approves each person by hand.
update public.access_settings set requests_open = true;
