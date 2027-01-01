-- Two links between the public website and the portal:
--
-- - website_inquiries: booth, equipment and contact requests visitors send
--   from the website. They arrive in the portal, and the sales team is told.
-- - website_posts: news and notices staff publish from the portal.
--
-- The website uses the publishable (anon) key. It can file a request through
-- one checked function and read one view of published posts, nothing else.
-- The last part takes back function rights nobody needs.

-- ---------------------------------------------------------------------------
-- Requests from the website
-- ---------------------------------------------------------------------------
create table public.website_inquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('booth', 'equipment', 'plan', 'notify', 'contact')),
  locale text not null default 'fa' check (locale in ('fa', 'en')),
  full_name text not null check (length(full_name) between 2 and 120),
  company text check (length(company) <= 160),
  phone text check (length(phone) <= 20),
  email text check (length(email) <= 254),
  -- The name the visitor chose on the website, and the matching exhibition.
  exhibition_name text check (length(exhibition_name) <= 300),
  exhibition_id uuid references public.exhibitions (id) on delete set null,
  area_m2 numeric(8, 2) check (area_m2 is null or area_m2 between 0 and 5000),
  -- The request as readable text, exactly as the visitor saw it.
  message text not null check (length(message) between 1 and 6000),
  state text not null default 'new' check (state in ('new', 'contacted', 'converted', 'closed', 'spam')),
  assignee_id uuid references public.staff_members (id) on delete set null,
  company_id uuid references public.companies (id) on delete set null,
  deal_id uuid references public.deals (id) on delete set null,
  staff_note text check (length(staff_note) <= 2000),
  handled_by uuid references public.staff_members (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (phone is not null or email is not null)
);

create index website_inquiries_state_idx on public.website_inquiries (state, created_at desc);
create index website_inquiries_recent_idx on public.website_inquiries (created_at desc);

create trigger website_inquiries_touch
before update on public.website_inquiries
for each row execute function public.touch_updated_at();

create trigger website_inquiries_audit
after update or delete on public.website_inquiries
for each row execute function public.audit_row();

revoke all on public.website_inquiries from public, anon, authenticated, service_role;
grant select, delete on public.website_inquiries to authenticated;
-- What the visitor wrote stays as it was; staff change only how it is handled.
grant update (state, assignee_id, company_id, deal_id, staff_note, handled_by, handled_at, exhibition_id)
  on public.website_inquiries to authenticated;
grant all on public.website_inquiries to service_role;

alter table public.website_inquiries enable row level security;
create policy website_inquiries_select on public.website_inquiries
  for select to authenticated using (public.is_staff());
create policy website_inquiries_update on public.website_inquiries
  for update to authenticated
  using (public.has_role('member')) with check (public.has_role('member'));
create policy website_inquiries_delete on public.website_inquiries
  for delete to authenticated using (public.has_role('manager'));

-- Tells the sales team: the bell (and the phone app) for sales, or for the
-- managers when nobody is in sales yet, and one line in the sales channel.
create or replace function public.notify_website_inquiry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_label text := case new.kind
    when 'booth' then 'درخواست غرفه'
    when 'equipment' then 'درخواست تجهیزات'
    when 'plan' then 'درخواست پلان سالن'
    when 'notify' then 'درخواست اطلاع‌رسانی'
    else 'پیام تازه'
  end;
  v_who text := coalesce(new.company, new.full_name);
  v_link text := '/staff/website?inquiry=' || new.id;
begin
  insert into public.notifications (recipient_id, actor_id, kind, title, body, entity_type, entity_id, link)
  select s.id, null, 'website.inquiry', v_label || ' از سایت: ' || v_who, new.exhibition_name, 'website_inquiry', new.id, v_link
  from public.staff_members s
  where s.status = 'active'
    and case
      when exists (
        select 1 from public.staff_members x
        where x.status = 'active' and 'sales' = any (x.departments) and public.role_rank(x.role) >= public.role_rank('member')
      ) then 'sales' = any (s.departments) and public.role_rank(s.role) >= public.role_rank('member')
      else public.role_rank(s.role) >= public.role_rank('manager')
    end;

  -- The channel line names only who asked and for what; details stay in the inbox.
  if exists (select 1 from public.chat_channels where slug = 'sales' and kind = 'channel' and archived_at is null) then
    perform public.chat_post_as_bot(
      'sales', 'وب‌سایت', '🌐 ' || v_label || ' از سایت: ' || v_who || coalesce(' · ' || new.exhibition_name, ''),
      'alert', v_link, 'website_inquiry', new.id
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_website_inquiry() from public, anon, authenticated, service_role;

create trigger website_inquiries_notify
after insert on public.website_inquiries
for each row execute function public.notify_website_inquiry();

-- The one way in from the website. Checks and trims everything, and limits
-- how many requests can arrive, because anyone can call it. Returns a short
-- reference the visitor can quote on the phone.
create or replace function public.submit_website_inquiry(
  p_kind text,
  p_full_name text,
  p_message text,
  p_phone text default null,
  p_email text default null,
  p_company text default null,
  p_exhibition text default null,
  p_area_m2 numeric default null,
  p_locale text default 'fa'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(regexp_replace(coalesce(p_full_name, ''), '\s+', ' ', 'g')), '');
  v_company text := nullif(btrim(regexp_replace(coalesce(p_company, ''), '\s+', ' ', 'g')), '');
  v_exhibition text := nullif(btrim(regexp_replace(coalesce(p_exhibition, ''), '\s+', ' ', 'g')), '');
  v_message text := nullif(btrim(coalesce(p_message, '')), '');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_phone text := nullif(regexp_replace(
    translate(coalesce(p_phone, ''), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'),
    '[[:space:]().-]', '', 'g'
  ), '');
  v_id uuid;
begin
  if p_kind is null or p_kind not in ('booth', 'equipment', 'plan', 'notify', 'contact') then
    raise exception 'inquiry:kind';
  end if;
  if v_name is null or length(v_name) not between 2 and 120 then
    raise exception 'inquiry:name';
  end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9]{7,15}$' then
    raise exception 'inquiry:phone';
  end if;
  if v_email is not null and (length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
    raise exception 'inquiry:email';
  end if;
  if v_phone is null and v_email is null then
    raise exception 'inquiry:reach';
  end if;
  if v_message is null or length(v_message) > 6000 or length(v_company) > 160 or length(v_exhibition) > 300 then
    raise exception 'inquiry:text';
  end if;

  -- One at a time, so two requests cannot both take the last place.
  perform pg_advisory_xact_lock(hashtext('public.website_inquiries'));
  if (select count(*) from public.website_inquiries where created_at > now() - interval '1 hour') >= 120
    or (
      select count(*) from public.website_inquiries
      where created_at > now() - interval '1 hour'
        and (phone = v_phone or email = v_email)
    ) >= 5
  then
    raise exception 'inquiry:later';
  end if;

  insert into public.website_inquiries
    (kind, locale, full_name, company, phone, email, exhibition_name, exhibition_id, area_m2, message)
  values (
    p_kind,
    case when p_locale = 'en' then 'en' else 'fa' end,
    v_name, v_company, v_phone, v_email, v_exhibition,
    (
      select e.id from public.exhibitions e
      where v_exhibition is not null and e.website_listed and e.status <> 'archived'
        and v_exhibition in (
          e.name_fa, e.name_en,
          e.name_fa || ' ' || e.year_label, e.name_en || ' ' || e.year_label
        )
      order by e.starts_on desc nulls last
      limit 1
    ),
    case when p_area_m2 between 1 and 5000 then round(p_area_m2, 2) end,
    v_message
  )
  returning id into v_id;
  return upper(left(v_id::text, 8));
end;
$$;

revoke execute on function public.submit_website_inquiry(text, text, text, text, text, text, text, numeric, text)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_website_inquiry(text, text, text, text, text, text, text, numeric, text)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- News and notices for the website
-- ---------------------------------------------------------------------------
create table public.website_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  kind text not null default 'news' check (kind in ('news', 'notice')),
  title_fa text not null check (length(btrim(title_fa)) between 1 and 200),
  title_en text check (length(title_en) <= 200),
  summary_fa text check (length(summary_fa) <= 500),
  summary_en text check (length(summary_en) <= 500),
  body_fa text not null default '' check (length(body_fa) <= 20000),
  body_en text check (length(body_en) <= 20000),
  -- A file in the public "website" bucket.
  image_path text check (length(image_path) <= 300),
  pinned boolean not null default false,
  published boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.staff_members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not published or published_at is not null)
);

create index website_posts_published_idx on public.website_posts (published_at desc) where published;

create trigger website_posts_touch
before update on public.website_posts
for each row execute function public.touch_updated_at();

create trigger website_posts_audit
after insert or update or delete on public.website_posts
for each row execute function public.audit_row();

-- Managers, and anyone in marketing who can edit.
create or replace function public.can_manage_website()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role('manager') or (public.has_role('member') and public.in_department('marketing'));
$$;

revoke execute on function public.can_manage_website() from public, anon, service_role;
grant execute on function public.can_manage_website() to authenticated;

revoke all on public.website_posts from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.website_posts to authenticated;
grant all on public.website_posts to service_role;

alter table public.website_posts enable row level security;
create policy website_posts_select on public.website_posts
  for select to authenticated using (public.is_staff());
create policy website_posts_insert on public.website_posts
  for insert to authenticated with check (public.can_manage_website());
create policy website_posts_update on public.website_posts
  for update to authenticated
  using (public.can_manage_website()) with check (public.can_manage_website());
create policy website_posts_delete on public.website_posts
  for delete to authenticated using (public.can_manage_website());

-- Reads with its owner's rights on purpose, like website_exhibitions: it is
-- the public window, and shows only posts whose publishing time has come.
create view public.website_news as
  select slug, kind, title_fa, title_en, summary_fa, summary_en, body_fa, body_en,
         image_path, pinned, published_at, updated_at
  from public.website_posts
  where published and published_at <= now();

comment on view public.website_news is
  'Published news and notices for the public website. Read with the anon key.';

revoke all on public.website_news from public, anon, authenticated, service_role;
grant select on public.website_news to anon, authenticated;

-- Pictures for posts. Public to read, because the website shows them.
insert into storage.buckets (id, name, public, file_size_limit)
values ('website', 'website', true, 8388608)
on conflict (id) do nothing;

create policy website_files_read on storage.objects
  for select to authenticated using (bucket_id = 'website' and public.is_staff());
create policy website_files_upload on storage.objects
  for insert to authenticated with check (bucket_id = 'website' and public.can_manage_website());
create policy website_files_update on storage.objects
  for update to authenticated using (bucket_id = 'website' and public.can_manage_website());
create policy website_files_delete on storage.objects
  for delete to authenticated using (bucket_id = 'website' and public.can_manage_website());

-- ---------------------------------------------------------------------------
-- Live updates for open portal screens
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.website_inquiries, public.website_posts;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function rights
-- ---------------------------------------------------------------------------
-- Triggers run these; nobody has to call them.
revoke execute on function
  public.activity_after_insert(),
  public.deal_after_stage_change(),
  public.guard_staff_change(),
  public.notify_task_change(),
  public.notify_task_comment()
from public, anon, authenticated;

-- The access rules call these for signed-in people only. Visitors who are not
-- signed in have no reason to.
revoke execute on function
  public.can_manage_finance(),
  public.chat_can_post(uuid),
  public.chat_can_read(uuid),
  public.chat_is_member(uuid),
  public.chat_open_direct(uuid),
  public.current_staff_id(),
  public.has_role(public.staff_role),
  public.in_department(public.department),
  public.is_staff(),
  public.mark_notifications_read(uuid[])
from public, anon;
grant execute on function
  public.can_manage_finance(),
  public.chat_can_post(uuid),
  public.chat_can_read(uuid),
  public.chat_is_member(uuid),
  public.chat_open_direct(uuid),
  public.current_staff_id(),
  public.has_role(public.staff_role),
  public.in_department(public.department),
  public.is_staff(),
  public.mark_notifications_read(uuid[])
to authenticated, service_role;
