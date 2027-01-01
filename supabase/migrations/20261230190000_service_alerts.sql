-- Tell the people who provide the service as soon as a booth is sold, needs
-- furniture or needs anything else. Until now only tasks and the red problem
-- flag did that; a sale or a furniture list just appeared on open screens.
--
-- Who hears about it: the managers named on the booth. If nobody is named,
-- operations and logistics; if there is nobody there either, the managers of
-- the company. Whoever made the change is never told about their own change.
-- Rows that come from a workbook import are left out.

create or replace function public.service_recipients(p_booth uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with named as (
    select s.id
    from public.booths b
    join public.staff_members s on s.id = any (b.manager_ids)
    where b.id = p_booth and s.status = 'active'
  ), crew as (
    select s.id
    from public.staff_members s
    where s.status = 'active'
      and s.departments && array['operations', 'logistics']::public.department[]
      and public.role_rank(s.role) >= public.role_rank('member')
  ), managers as (
    select s.id
    from public.staff_members s
    where s.status = 'active' and public.role_rank(s.role) >= public.role_rank('manager')
  )
  select id from named
  union all select id from crew where not exists (select 1 from named)
  union all select id from managers where not exists (select 1 from named) and not exists (select 1 from crew);
$$;

-- One alert per colleague. A list is often typed line by line, so while an
-- alert of the same kind about the same thing is unread and fresh, it is
-- brought up to date instead of ringing again.
create or replace function public.send_service_alert(
  p_kind text, p_booth uuid, p_title text, p_body text, p_entity_type text, p_entity uuid, p_link text, p_only uuid[] default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.current_staff_id();
  who uuid;
begin
  for who in
    select distinct r from (
      select unnest(p_only) as r
      union all select x from public.service_recipients(p_booth) x where p_only is null
    ) people
    where r is not null and r is distinct from actor
  loop
    update public.notifications
    set title = p_title, body = p_body, link = p_link, actor_id = actor, created_at = now()
    where recipient_id = who and kind = p_kind and entity_id = p_entity
      and read_at is null and created_at > now() - interval '30 minutes';
    if not found then
      insert into public.notifications (recipient_id, actor_id, kind, title, body, entity_type, entity_id, link)
      values (who, actor, p_kind, p_title, p_body, p_entity_type, p_entity, p_link);
    end if;
  end loop;
end;
$$;

-- "۴ میز، ۲ صندلی" for a booth, or for a company that has no booth yet.
create or replace function public.furniture_summary(p_booth uuid, p_deal uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select string_agg(translate(l.qty::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹') || ' ' || l.name, '، ' order by l.qty desc, l.name)
  from (
    select i.name_fa as name, sum(o.quantity) as qty
    from public.equipment_orders o
    join public.inventory_items i on i.id = o.item_id
    where o.stage not in ('cancelled', 'collected')
      and case when p_booth is not null then o.booth_id = p_booth else o.deal_id = p_deal and o.booth_id is null end
    group by i.name_fa
    order by sum(o.quantity) desc, i.name_fa
    limit 8
  ) l;
$$;

create or replace function public.notify_booth_service()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  taken constant public.booth_status[] := array['reserved', 'contracted', 'paid']::public.booth_status[];
  was public.booth_status := case when tg_op = 'UPDATE' then old.status end;
  had uuid := case when tg_op = 'UPDATE' then old.deal_id end;
  before uuid[] := case when tg_op = 'UPDATE' then old.manager_ids else '{}' end;
  added uuid[];
  company text;
  link text := '/staff/map?booth=' || new.id;
begin
  if tg_op = 'INSERT' and new.import_key is not null then
    return new;
  end if;
  select c.name_fa into company
  from public.deals d join public.companies c on c.id = d.company_id
  where d.id = coalesce(new.deal_id, had);

  if new.status = any (taken) then
    if new.status in ('contracted', 'paid') and (was is null or was not in ('contracted', 'paid')) then
      perform public.send_service_alert('booth.sold', new.id, 'غرفه ' || new.code || ' فروخته شد',
        concat_ws(' · ', company, public.furniture_summary(new.id, null)), 'booth', new.id, link);
    elsif was is null or not (was = any (taken)) or new.deal_id is distinct from had then
      perform public.send_service_alert('booth.reserved', new.id, 'غرفه ' || new.code || ' رزرو شد',
        concat_ws(' · ', company, public.furniture_summary(new.id, null)), 'booth', new.id, link);
    end if;
  elsif was = any (taken) then
    perform public.send_service_alert('booth.freed', new.id, 'غرفه ' || new.code || ' آزاد شد',
      concat_ws(' · ', company, 'خدمات این غرفه را متوقف کنید'), 'booth', new.id, link);
  end if;

  -- Someone put in charge of a booth that is already taken needs to know too.
  if new.status = any (taken) then
    select array_agg(x) into added from unnest(new.manager_ids) x where not (x = any (before));
    if added is not null and was = any (taken) then
      perform public.send_service_alert('booth.assigned', new.id, 'مسئول غرفه ' || new.code || ' شدید',
        concat_ws(' · ', company, public.furniture_summary(new.id, null)), 'booth', new.id, link, added);
    end if;
  end if;
  return new;
end;
$$;

-- After booths_carry_furniture (triggers run by name), so waiting furniture is already on the booth.
create trigger booths_service_alert
after insert or update of status, deal_id, manager_ids on public.booths
for each row execute function public.notify_booth_service();

create or replace function public.notify_deal_service()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  company text;
  spot record;
  confirmed boolean := new.furniture_confirmed_at is not null and old.furniture_confirmed_at is null;
  noted boolean := nullif(trim(new.furniture_notes), '') is not null and new.furniture_notes is distinct from old.furniture_notes;
begin
  if not confirmed and not noted then
    return new;
  end if;
  select c.name_fa into company from public.companies c where c.id = new.company_id;
  -- Each of the company's booths, or the company itself while it has none.
  for spot in
    select b.id, b.code from public.booths b where b.deal_id = new.id
    union all
    select null, null where not exists (select 1 from public.booths b where b.deal_id = new.id)
  loop
    if confirmed then
      perform public.send_service_alert('furniture.confirmed', spot.id,
        coalesce('تجهیزات غرفه ' || spot.code || ' نهایی شد', 'فهرست تجهیزات ' || company || ' نهایی شد'),
        concat_ws(' · ', company, public.furniture_summary(spot.id, new.id)),
        case when spot.id is null then 'deal' else 'booth' end, coalesce(spot.id, new.id),
        coalesce('/staff/map?booth=' || spot.id, '/staff/crm/' || new.company_id));
    end if;
    if noted then
      perform public.send_service_alert('service.requested', spot.id,
        coalesce('درخواست خدمات برای غرفه ' || spot.code, 'درخواست خدمات از ' || company),
        concat_ws(' · ', company, left(trim(new.furniture_notes), 300)),
        case when spot.id is null then 'deal' else 'booth' end, coalesce(spot.id, new.id),
        coalesce('/staff/map?booth=' || spot.id, '/staff/crm/' || new.company_id));
    end if;
  end loop;
  return new;
end;
$$;

create trigger deals_service_alert
after update of furniture_confirmed_at, furniture_notes on public.deals
for each row execute function public.notify_deal_service();

create or replace function public.notify_furniture_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  line public.equipment_orders := case when tg_op = 'DELETE' then old else new end;
  booth_code text;
  company text;
begin
  -- Deliveries and collections are the crew's own work; only what is wanted counts.
  if tg_op = 'UPDATE' and new.quantity = old.quantity
     and not (new.stage = 'cancelled' and old.stage <> 'cancelled') then
    return null;
  end if;
  if line.import_key is not null or (tg_op <> 'UPDATE' and line.stage not in ('requested', 'reserved', 'prepared')) then
    return null;
  end if;
  -- Nothing to say while a whole exhibition is being removed.
  if not exists (select 1 from public.exhibitions e where e.id = line.exhibition_id) then
    return null;
  end if;
  -- Without a booth the list is still being talked over; confirming it is what counts.
  if line.booth_id is null then
    return null;
  end if;
  select b.code, c.name_fa into booth_code, company
  from public.booths b
  left join public.deals d on d.id = b.deal_id
  left join public.companies c on c.id = d.company_id
  where b.id = line.booth_id;
  if booth_code is null then
    return null;
  end if;
  perform public.send_service_alert('furniture.requested', line.booth_id, 'تجهیزات غرفه ' || booth_code || ' تغییر کرد',
    concat_ws(' · ', company, coalesce(public.furniture_summary(line.booth_id, null), 'دیگر چیزی لازم نیست')),
    'booth', line.booth_id, '/staff/map?booth=' || line.booth_id);
  return null;
end;
$$;

create trigger equipment_orders_service_alert
after insert or update of quantity, stage or delete on public.equipment_orders
for each row execute function public.notify_furniture_change();

-- The red flag: as before, but never into silence. When nobody else is on the
-- booth or the deal, the people above hear about it.
create or replace function public.notify_problem()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := public.current_staff_id();
  booth_code text;
  title text;
  link text;
  people uuid[];
begin
  select b.code into booth_code from public.booths b where b.id = new.booth_id;
  title := coalesce('مشکل در غرفه ' || booth_code, 'مشکل ثبت شد');
  link := case when new.booth_id is not null then '/staff/map?booth=' || new.booth_id else '/staff/problems' end;

  if tg_op = 'INSERT' and new.resolved_at is null then
    select array_agg(distinct r) into people
    from (
      select unnest(b.manager_ids) as r from public.booths b where b.id = new.booth_id
      union all select d.owner_id from public.deals d where d.id = new.deal_id
      union all select new.assignee_id
    ) named
    where r is not null and r is distinct from actor;
    if people is null then
      select array_agg(distinct x) into people from public.service_recipients(new.booth_id) x where x is distinct from actor;
    end if;
    insert into public.notifications (recipient_id, actor_id, kind, title, body, entity_type, entity_id, link)
    select r, actor, 'problem.raised', title, coalesce(new.note, new.step::text), 'problem', new.id, link
    from unnest(coalesce(people, '{}')) r;
  elsif tg_op = 'UPDATE' and new.assignee_id is not null and new.assignee_id is distinct from old.assignee_id
        and new.assignee_id is distinct from actor and new.resolved_at is null then
    insert into public.notifications (recipient_id, actor_id, kind, title, body, entity_type, entity_id, link)
    values (new.assignee_id, actor, 'problem.assigned', title, coalesce(new.note, new.step::text), 'problem', new.id, link);
  end if;

  if tg_op = 'UPDATE' and new.resolved_at is not null and old.resolved_at is null
     and new.raised_by is not null and new.raised_by is distinct from actor then
    insert into public.notifications (recipient_id, actor_id, kind, title, body, entity_type, entity_id, link)
    values (new.raised_by, actor, 'problem.resolved', title, new.resolution, 'problem', new.id, link);
  end if;
  return new;
end;
$$;

-- Only the triggers call these.
revoke execute on function
  public.service_recipients(uuid),
  public.send_service_alert(text, uuid, text, text, text, uuid, text, uuid[]),
  public.furniture_summary(uuid, uuid),
  public.notify_booth_service(),
  public.notify_deal_service(),
  public.notify_furniture_change()
from public, anon, authenticated, service_role;
