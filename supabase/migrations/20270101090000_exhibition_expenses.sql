-- What an exhibition costs: hall rent, building, equipment, advertising, people,
-- transport and the rest. With income from invoices and payments this gives the
-- profit of each exhibition in the accounting page.
--
-- Only people who may handle money (managers, and members of the finance or
-- sales department) see or change costs. Deleting stays with admins, like
-- payments. Every change is kept in the audit trail.

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references public.exhibitions (id) on delete cascade,
  category text not null default 'other'
    check (category in ('venue', 'build', 'equipment', 'marketing', 'staff', 'transport', 'hospitality', 'permits', 'other')),
  title text not null check (length(btrim(title)) > 0),
  payee text,
  amount bigint not null check (amount > 0),
  currency public.currency_code not null default 'IRR',
  spent_on date not null default current_date,
  paid boolean not null default true,
  reference text,
  notes text,
  import_key text unique,
  created_by uuid references public.staff_members (id) on delete set null default public.current_staff_id(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index expenses_exhibition_idx on public.expenses (exhibition_id, spent_on);

create trigger expenses_touch before update on public.expenses
for each row execute function public.touch_updated_at();
create trigger expenses_audit after insert or update or delete on public.expenses
for each row execute function public.audit_row();

alter table public.expenses enable row level security;
create policy expenses_select on public.expenses
  for select to authenticated using ((select public.can_manage_finance()));
create policy expenses_insert on public.expenses
  for insert to authenticated with check ((select public.can_manage_finance()));
create policy expenses_update on public.expenses
  for update to authenticated
  using ((select public.can_manage_finance())) with check ((select public.can_manage_finance()));
create policy expenses_delete on public.expenses
  for delete to authenticated using ((select public.has_role('admin')));

revoke all on public.expenses from anon;
grant select, insert, update, delete on public.expenses to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.expenses;
  end if;
end;
$$;
