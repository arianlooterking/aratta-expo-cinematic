-- Booth sold, furniture and other services: who is told, and that nobody is flooded.
-- Runs as one transaction and rolls back.
begin;
create schema alert_test;
create function alert_test.act(p_user uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  execute 'set local role authenticated';
end;
$$;
-- "kind>name" for every alert since the last look, then forgets them.
create function alert_test.heard() returns text language plpgsql security definer set search_path = '' as $$
declare
  result text;
begin
  select coalesce(string_agg(n.kind || '>' || s.display_name, ' ' order by n.kind, s.display_name), '-') into result
  from public.notifications n join public.staff_members s on s.id = n.recipient_id;
  delete from public.notifications;
  return result;
end;
$$;
create function alert_test.body(p_kind text) returns text language sql security definer set search_path = '' as $$
  select min(title || ' | ' || coalesce(body, '') || ' | ' || link) from public.notifications where kind = p_kind
$$;
create function alert_test.expect(got text, want text, label text) returns void language plpgsql as $$
begin
  if got is distinct from want then
    raise exception '%: expected "%", got "%"', label, want, got;
  end if;
end;
$$;
grant usage on schema alert_test to public;
grant execute on all functions in schema alert_test to public;

insert into public.staff_members (id, email, role, display_name, departments) values
  ('00000000-0000-0000-0000-0000000000e1', 'sales@example.test', 'member', 'sales', '{sales}'),
  ('00000000-0000-0000-0000-0000000000e2', 'floor@example.test', 'member', 'floor', '{operations}'),
  ('00000000-0000-0000-0000-0000000000e3', 'crew@example.test', 'member', 'crew', '{logistics}'),
  ('00000000-0000-0000-0000-0000000000e4', 'boss@example.test', 'manager', 'boss', '{executive}'),
  ('00000000-0000-0000-0000-0000000000e5', 'view@example.test', 'viewer', 'view', '{operations}');
insert into auth.users (id, email, email_confirmed_at) values
  ('10000000-0000-0000-0000-0000000000e1', 'sales@example.test', now()),
  ('10000000-0000-0000-0000-0000000000e2', 'floor@example.test', now()),
  ('10000000-0000-0000-0000-0000000000e3', 'crew@example.test', now()),
  ('10000000-0000-0000-0000-0000000000e4', 'boss@example.test', now()),
  ('10000000-0000-0000-0000-0000000000e5', 'view@example.test', now());
insert into public.exhibitions (id, slug, name_fa) values ('20000000-0000-0000-0000-0000000000e1', 'alerts', 'آزمون');
insert into public.halls (id, exhibition_id, name_fa, width_m, depth_m) values
  ('30000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'سالن', 40, 30);
insert into public.booths (id, exhibition_id, hall_id, code, x, y, width, depth, manager_ids) values
  ('40000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', '30000000-0000-0000-0000-0000000000e1', 'A-1', 1, 1, 3, 4, array['00000000-0000-0000-0000-0000000000e2']::uuid[]),
  ('40000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e1', '30000000-0000-0000-0000-0000000000e1', 'A-2', 6, 1, 3, 4, '{}');
insert into public.companies (id, name_fa) values
  ('50000000-0000-0000-0000-0000000000e1', 'مس'), ('50000000-0000-0000-0000-0000000000e2', 'فولاد');
insert into public.inventory_items (id, sku, name_fa, category, on_hand) values
  ('60000000-0000-0000-0000-0000000000e1', 'ALERT-T', 'میز', 'furniture', 50),
  ('60000000-0000-0000-0000-0000000000e2', 'ALERT-C', 'صندلی', 'furniture', 50);

select alert_test.act('10000000-0000-0000-0000-0000000000e1');
insert into public.deals (id, exhibition_id, company_id, owner_id, stage) values
  ('70000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1', 'negotiation'),
  ('70000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e1', 'negotiation');
select alert_test.expect(alert_test.heard(), '-', 'a new deal alone tells nobody');

-- Furniture agreed before there is a booth waits quietly, then arrives with the booth.
insert into public.equipment_orders (exhibition_id, deal_id, item_id, quantity) values
  ('20000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-0000000000e1', '60000000-0000-0000-0000-0000000000e1', 4);
select alert_test.expect(alert_test.heard(), '-', 'a list without a booth waits');
update public.booths set deal_id = '70000000-0000-0000-0000-0000000000e1' where code = 'A-1';
select alert_test.expect(alert_test.body('booth.reserved'), 'غرفه A-1 رزرو شد | مس · ۴ میز | /staff/map?booth=40000000-0000-0000-0000-0000000000e1', 'the alert says who and what');
select alert_test.expect(alert_test.heard(), 'booth.reserved>floor', 'giving a booth tells its manager');
update public.booths set status = 'contracted' where code = 'A-1';
select alert_test.expect(alert_test.heard(), 'booth.sold>floor', 'marking it sold tells its manager');
update public.booths set status = 'paid' where code = 'A-1';
update public.booths set notes = 'x' where code = 'A-1';
select alert_test.expect(alert_test.heard(), '-', 'payment and notes are not service news');

-- Tapping a list together rings once and stays up to date.
insert into public.equipment_orders (id, exhibition_id, booth_id, deal_id, item_id, quantity) values
  ('80000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', '40000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-0000000000e1', '60000000-0000-0000-0000-0000000000e2', 1);
update public.equipment_orders set quantity = 2 where id = '80000000-0000-0000-0000-0000000000e1';
update public.equipment_orders set quantity = 9 where id = '80000000-0000-0000-0000-0000000000e1';
select alert_test.expect(alert_test.body('furniture.requested'), 'تجهیزات غرفه A-1 تغییر کرد | مس · ۹ صندلی، ۴ میز | /staff/map?booth=40000000-0000-0000-0000-0000000000e1', 'the one alert shows the latest list');
select alert_test.expect(alert_test.heard(), 'furniture.requested>floor', 'three taps, one alert');
update public.deals set furniture_confirmed_at = now(), furniture_notes = 'برق سه فاز' where id = '70000000-0000-0000-0000-0000000000e1';
select alert_test.expect(alert_test.heard(), 'furniture.confirmed>floor service.requested>floor', 'confirmed list and another service');
update public.deals set stage = 'won' where id = '70000000-0000-0000-0000-0000000000e1';
select alert_test.expect(alert_test.heard(), '-', 'the sales stage alone is not service news');

-- The crew's own deliveries don't ring.
select alert_test.act('10000000-0000-0000-0000-0000000000e3');
update public.equipment_orders set stage = 'delivered', delivered_qty = 9 where id = '80000000-0000-0000-0000-0000000000e1';
select alert_test.expect(alert_test.heard(), '-', 'a delivery is not a request');

-- Nobody named on the booth: operations and logistics, but not viewers, and never yourself.
select alert_test.act('10000000-0000-0000-0000-0000000000e1');
update public.booths set deal_id = '70000000-0000-0000-0000-0000000000e2', status = 'contracted' where code = 'A-2';
select alert_test.expect(alert_test.heard(), 'booth.sold>crew booth.sold>floor', 'no manager on the booth');
insert into public.problems (exhibition_id, booth_id, step) values
  ('20000000-0000-0000-0000-0000000000e1', '40000000-0000-0000-0000-0000000000e2', 'power');
select alert_test.expect(alert_test.heard(), 'problem.raised>crew problem.raised>floor', 'a red flag is never silent');
select alert_test.act('10000000-0000-0000-0000-0000000000e2');
update public.deals set furniture_notes = 'تابلو' where id = '70000000-0000-0000-0000-0000000000e2';
select alert_test.expect(alert_test.heard(), 'service.requested>crew', 'not about your own change');

-- Put in charge later, and a booth given back.
select alert_test.act('10000000-0000-0000-0000-0000000000e4');
update public.booths set manager_ids = array['00000000-0000-0000-0000-0000000000e3']::uuid[] where code = 'A-2';
select alert_test.expect(alert_test.heard(), 'booth.assigned>crew', 'the new manager is told');
update public.booths set deal_id = null where code = 'A-2';
select alert_test.expect(alert_test.heard(), 'booth.freed>crew', 'and told to stop when it is given back');

-- Imports and removals stay quiet, and nobody can send alerts by hand.
reset role;
select set_config('request.jwt.claim.sub', '', true);
insert into public.booths (exhibition_id, hall_id, code, x, y, width, depth, status, import_key) values
  ('20000000-0000-0000-0000-0000000000e1', '30000000-0000-0000-0000-0000000000e1', 'A-3', 12, 1, 3, 4, 'contracted', 'wb-1');
select alert_test.expect(alert_test.heard(), '-', 'an imported booth is not news');
delete from public.exhibitions where id = '20000000-0000-0000-0000-0000000000e1';
select alert_test.expect(alert_test.heard(), '-', 'removing an exhibition is quiet');
select alert_test.act('10000000-0000-0000-0000-0000000000e1');
do $$
begin
  perform public.send_service_alert('booth.sold', null, 'x', 'x', 'booth', gen_random_uuid(), '/x', array['00000000-0000-0000-0000-0000000000e4']::uuid[]);
  raise exception 'a colleague could send alerts directly';
exception when insufficient_privilege then null;
end;
$$;
rollback;
