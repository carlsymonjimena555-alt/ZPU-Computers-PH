-- ZPU Computers PH - change detection and deletion log
-- Applied to the live project on 2026-12-13 (migration: add_change_tracking_and_deletion_log).
-- Additive only: new columns, one new table, triggers. Nothing existing is changed or removed.

-- 1) Change timestamps (backfilled from the existing creation ts, epoch ms)
alter table public.orders add column if not exists updated_at timestamptz;
alter table public.purchase_orders add column if not exists updated_at timestamptz;

update public.orders set updated_at = coalesce(updated_at, to_timestamp(ts / 1000.0)) where updated_at is null;
update public.purchase_orders set updated_at = coalesce(updated_at, to_timestamp(ts / 1000.0)) where updated_at is null;

alter table public.orders alter column updated_at set default now();
alter table public.orders alter column updated_at set not null;
alter table public.purchase_orders alter column updated_at set default now();
alter table public.purchase_orders alter column updated_at set not null;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists trg_purchase_orders_updated_at on public.purchase_orders;
create trigger trg_purchase_orders_updated_at before update on public.purchase_orders
  for each row execute function public.set_updated_at();

-- 2) Deletion log (record keys only, no customer data)
create table if not exists public.deleted_records (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_key text not null,
  deleted_at timestamptz not null default now(),
  deleted_by uuid default auth.uid()
);
create index if not exists deleted_records_deleted_at_idx on public.deleted_records (deleted_at);
alter table public.deleted_records enable row level security;

drop policy if exists "admins read deleted_records" on public.deleted_records;
create policy "admins read deleted_records" on public.deleted_records
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create or replace function public.log_deleted_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.deleted_records (table_name, record_key)
  values (tg_table_name, coalesce(to_jsonb(old)->>'no', to_jsonb(old)->>'id'));
  return old;
end;
$$;
revoke all on function public.log_deleted_record() from public, anon, authenticated;

drop trigger if exists trg_orders_deleted on public.orders;
create trigger trg_orders_deleted after delete on public.orders
  for each row execute function public.log_deleted_record();
drop trigger if exists trg_order_items_deleted on public.order_items;
create trigger trg_order_items_deleted after delete on public.order_items
  for each row execute function public.log_deleted_record();
drop trigger if exists trg_purchase_orders_deleted on public.purchase_orders;
create trigger trg_purchase_orders_deleted after delete on public.purchase_orders
  for each row execute function public.log_deleted_record();
drop trigger if exists trg_purchase_order_items_deleted on public.purchase_order_items;
create trigger trg_purchase_order_items_deleted after delete on public.purchase_order_items
  for each row execute function public.log_deleted_record();
drop trigger if exists trg_order_returns_deleted on public.order_returns;
create trigger trg_order_returns_deleted after delete on public.order_returns
  for each row execute function public.log_deleted_record();
