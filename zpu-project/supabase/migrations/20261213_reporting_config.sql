-- ZPU Computers PH - reporting decisions
-- Applied to the live project on 2026-12-13 (migrations: add_reporting_config, mark_reporting_config_confirmed).

create table if not exists public.reporting_config (
  key text primary key,
  value text not null,
  note text,
  updated_at timestamptz not null default now(),
  status text not null default 'decided'
);
alter table public.reporting_config enable row level security;

drop policy if exists "admins read reporting_config" on public.reporting_config;
create policy "admins read reporting_config" on public.reporting_config
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

drop policy if exists "admins write reporting_config" on public.reporting_config;
create policy "admins write reporting_config" on public.reporting_config
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create or replace function public.touch_reporting_config()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists trg_reporting_config_updated_at on public.reporting_config;
create trigger trg_reporting_config_updated_at before update on public.reporting_config
  for each row execute function public.touch_reporting_config();

insert into public.reporting_config (key, value, note, status) values
 ('org_code', 'ZPU', 'Organization code for reporting (confirmed by owner 2026-12-13)', 'confirmed_by_owner'),
 ('currency', 'PHP', 'All prices and costs are in Philippine pesos (confirmed by owner 2026-12-13)', 'confirmed_by_owner'),
 ('tax_mode', 'vat_inclusive_12', 'Prices include 12% VAT; net and VAT derived on order_items', 'decided'),
 ('out_for_delivery_status', 'keep_as_own_status', 'Real status in orders and order_updates; not mapped to Processing (confirmed by owner 2026-12-13)', 'confirmed_by_owner'),
 ('unknown_status_handling', 'quarantine', 'Statuses outside Pending, Processing, Out for delivery, Completed, Cancelled go to quarantine', 'decided'),
 ('line_identity', 'order_items.id', 'Stable surrogate id; order_no + line_no is secondary', 'decided'),
 ('change_detection', 'updated_at + deleted_records', 'orders/purchase_orders.updated_at and deleted_records log', 'decided'),
 ('sales_channel', 'online', 'Every order is online (confirmed by owner 2026-12-13); edit if in-store orders are added', 'confirmed_by_owner'),
 ('build_service_jobs', 'out_of_scope', 'public.jobs is empty; revisit if it starts carrying revenue', 'decided'),
 ('purchase_order_item_shape', '{q,pid,cost,name}', 'cost is the unit purchase cost', 'decided'),
 ('trigger_test', 'passed', 'Rolled-back test 2026-12-13: orders.updated_at bumps on edit; deleting a purchase order is logged in deleted_records', 'verified'),
 ('live_app_test', 'pending_owner', 'Place and update a real order in the customer and manager apps to confirm nothing broke', 'pending'),
 ('real_token_test', 'pending_owner', 'Owner runs the real-token test', 'pending')
on conflict (key) do update set value = excluded.value, note = excluded.note, status = excluded.status;
