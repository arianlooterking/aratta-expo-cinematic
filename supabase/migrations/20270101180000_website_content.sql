-- The public website's texts, pictures, films and sections, edited from the
-- staff portal.
--
-- - website_content: one row per part of the site (the home page layout, a
--   built-in section's texts, or a section a colleague added). Each has a
--   draft colleagues work on and the published copy visitors see.
-- - website_content_versions: every published copy, so an earlier one can be
--   brought back. Written only by a trigger.
-- - website_media: the media library (pictures and films in the public
--   "website" bucket), with descriptions in both languages.
-- - staff_members.website_editor: an administrator can let one colleague edit
--   the website without making them a manager or moving them to marketing.
--
-- The website reads one view of published copies with the publishable key.
-- Nothing here deletes data.

-- ---------------------------------------------------------------------------
-- Who may edit
-- ---------------------------------------------------------------------------
alter table public.staff_members
  add column if not exists website_editor boolean not null default false;

comment on column public.staff_members.website_editor is
  'May edit the public website (content, media and news) whatever the role and department. Set by administrators.';

-- Managers, anyone in marketing who can edit, and colleagues given the right.
create or replace function public.can_manage_website()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role('manager')
    or (public.has_role('member') and public.in_department('marketing'))
    or exists (
      select 1 from public.staff_members s
      where s.user_id = auth.uid() and s.status = 'active' and s.website_editor
    );
$$;

revoke execute on function public.can_manage_website() from public, anon, service_role;
grant execute on function public.can_manage_website() to authenticated;

-- ---------------------------------------------------------------------------
-- Content
-- ---------------------------------------------------------------------------
create table public.website_content (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (
    key = 'layout'
    or key ~ '^area\.[a-z-]{2,30}$'
    or key ~ '^block\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ),
  -- Null when there is nothing waiting to be published.
  draft jsonb check (draft is null or (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 200000)),
  published jsonb check (published is null or (jsonb_typeof(published) = 'object' and octet_length(published::text) <= 200000)),
  published_at timestamptz,
  published_by uuid references public.staff_members (id) on delete set null,
  updated_by uuid references public.staff_members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (published is null or published_at is not null)
);

create trigger website_content_touch
before update on public.website_content
for each row execute function public.touch_updated_at();

create trigger website_content_audit
after insert or update or delete on public.website_content
for each row execute function public.audit_row();

revoke all on public.website_content from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.website_content to authenticated;
grant all on public.website_content to service_role;

alter table public.website_content enable row level security;
create policy website_content_select on public.website_content
  for select to authenticated using ((select public.is_staff()));
create policy website_content_insert on public.website_content
  for insert to authenticated with check ((select public.can_manage_website()));
create policy website_content_update on public.website_content
  for update to authenticated
  using ((select public.can_manage_website())) with check ((select public.can_manage_website()));
create policy website_content_delete on public.website_content
  for delete to authenticated using ((select public.can_manage_website()));

-- ---------------------------------------------------------------------------
-- Earlier published copies
-- ---------------------------------------------------------------------------
create table public.website_content_versions (
  id uuid primary key default gen_random_uuid(),
  content_key text not null,
  data jsonb not null,
  published_by uuid references public.staff_members (id) on delete set null,
  published_at timestamptz not null default now()
);

create index website_content_versions_key_idx on public.website_content_versions (content_key, published_at desc);

revoke all on public.website_content_versions from public, anon, authenticated, service_role;
grant select on public.website_content_versions to authenticated;
grant all on public.website_content_versions to service_role;

alter table public.website_content_versions enable row level security;
create policy website_content_versions_select on public.website_content_versions
  for select to authenticated using ((select public.is_staff()));

-- Keeps a copy each time something new is published, and says who did it.
create or replace function public.website_content_keep_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.published is not null
    and (tg_op = 'INSERT' or new.published is distinct from old.published) then
    insert into public.website_content_versions (content_key, data, published_by, published_at)
    values (new.key, new.published, coalesce(new.published_by, public.current_staff_id()), coalesce(new.published_at, now()));
  end if;
  return new;
end;
$$;

revoke execute on function public.website_content_keep_version() from public, anon, authenticated, service_role;

create trigger website_content_versions_keep
after insert or update of published on public.website_content
for each row execute function public.website_content_keep_version();

-- ---------------------------------------------------------------------------
-- Media library
-- ---------------------------------------------------------------------------
create table public.website_media (
  id uuid primary key default gen_random_uuid(),
  -- A file in the public "website" bucket.
  path text not null unique check (path ~ '^[A-Za-z0-9_.-]+(/[A-Za-z0-9_.-]+)*$' and path !~ '\.\.' and length(path) <= 300),
  kind text not null check (kind in ('image', 'video')),
  name text not null default '' check (length(name) <= 200),
  alt_fa text check (length(alt_fa) <= 200),
  alt_en text check (length(alt_en) <= 200),
  width integer check (width is null or width between 1 and 20000),
  height integer check (height is null or height between 1 and 20000),
  bytes bigint check (bytes is null or bytes between 0 and 104857600),
  duration_s numeric(8, 1) check (duration_s is null or duration_s >= 0),
  -- The still shown before a film plays, also in the bucket.
  poster_path text check (poster_path is null or (poster_path ~ '^[A-Za-z0-9_.-]+(/[A-Za-z0-9_.-]+)*$' and poster_path !~ '\.\.' and length(poster_path) <= 300)),
  created_by uuid references public.staff_members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index website_media_recent_idx on public.website_media (created_at desc);

create trigger website_media_touch
before update on public.website_media
for each row execute function public.touch_updated_at();

create trigger website_media_audit
after insert or update or delete on public.website_media
for each row execute function public.audit_row();

revoke all on public.website_media from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.website_media to authenticated;
grant all on public.website_media to service_role;

alter table public.website_media enable row level security;
create policy website_media_select on public.website_media
  for select to authenticated using ((select public.is_staff()));
create policy website_media_insert on public.website_media
  for insert to authenticated with check ((select public.can_manage_website()));
create policy website_media_update on public.website_media
  for update to authenticated
  using ((select public.can_manage_website())) with check ((select public.can_manage_website()));
create policy website_media_delete on public.website_media
  for delete to authenticated using ((select public.can_manage_website()));

-- Films need more room than news pictures: 50 MB, the most the plan allows
-- for one file. Only pictures, films and PDFs.
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
      'video/mp4', 'video/webm', 'video/quicktime', 'application/pdf'
    ]
where id = 'website';

-- ---------------------------------------------------------------------------
-- The public window
-- ---------------------------------------------------------------------------
-- Reads with its owner's rights on purpose, like website_news: it shows only
-- published copies, never drafts or who wrote them.
create view public.website_live_content as
  select key, published, published_at
  from public.website_content
  where published is not null;

comment on view public.website_live_content is
  'Published website texts, layout and added sections for the public website. Read with the anon key.';

revoke all on public.website_live_content from public, anon, authenticated, service_role;
grant select on public.website_live_content to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Live updates for open portal screens
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.website_content, public.website_media;
  end if;
end;
$$;
