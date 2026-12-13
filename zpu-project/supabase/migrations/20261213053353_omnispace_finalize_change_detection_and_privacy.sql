-- 1. Change detection for expenses and returns (existing rows start at now(), so the first sync re-reads them once)
alter table public.expenses add column if not exists updated_at timestamptz not null default now();
alter table public.order_returns add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at before update on public.expenses
  for each row execute function public.set_updated_at();

drop trigger if exists trg_order_returns_updated_at on public.order_returns;
create trigger trg_order_returns_updated_at before update on public.order_returns
  for each row execute function public.set_updated_at();

-- 2. Log expense deletions like orders, lines, returns and purchase orders
drop trigger if exists trg_expenses_deleted on public.expenses;
create trigger trg_expenses_deleted after delete on public.expenses
  for each row execute function public.log_deleted_record();

-- 3. Expose updated_at as the last column (create or replace keeps existing grants)
create or replace view omnispace.expenses as
select e.id as expense_id, e.expense_date, e.category, e.description, e.amount, e.vat_amount,
       e.supplier_brand, e.po_no, e.reference, e.created_at,
       'ZPU'::text as org_code, 'PHP'::text as currency,
       e.updated_at
from public.expenses e;

create or replace view omnispace.returns as
select r.id as return_id, r.order_no, r.order_item_id, r.product_id, r.qty, r.reason, r.status,
       r.refund_amount, r.restock,
       to_timestamp((r.requested_ts::numeric / 1000.0)::double precision) as requested_at,
       to_timestamp((r.processed_ts::numeric / 1000.0)::double precision) as processed_at,
       to_timestamp((r.money_received_ts::numeric / 1000.0)::double precision) as money_received_at,
       'ZPU'::text as org_code, 'PHP'::text as currency, 'online'::text as channel,
       r.updated_at
from public.order_returns r;

-- 4. Stop exposing the staff id in the deleted-records view (a column can't be dropped with create or replace)
drop view omnispace.deleted_orders;
create view omnispace.deleted_orders as
select id, table_name, record_key, deleted_at
from public.deleted_records;
revoke all on omnispace.deleted_orders from public;
grant select on omnispace.deleted_orders to omnispace_reader;
