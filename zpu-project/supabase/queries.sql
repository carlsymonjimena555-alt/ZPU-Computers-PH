-- ZPU Computers PH - useful verification and reporting queries
-- Run in Supabase SQL Editor. Read-only queries unless otherwise noted.

-- 1) Check normalized order lines against JSON order item arrays.
select
  o.no as order_no,
  jsonb_array_length(coalesce(o.items, '[]'::jsonb)) as json_line_count,
  count(oi.id) as normalized_line_count
from public.orders o
left join public.order_items oi on oi.order_no = o.no
group by o.no, o.items
order by o.no desc;

-- 2) Check normalized purchase order lines.
select
  po.no as purchase_order_no,
  jsonb_array_length(coalesce(po.items, '[]'::jsonb)) as json_line_count,
  count(poi.id) as normalized_line_count
from public.purchase_orders po
left join public.purchase_order_items poi on poi.purchase_order_no = po.no
group by po.no, po.items
order by po.no desc;

-- 3) Inventory movement history by product.
select
  p.id as product_id,
  p.name as product_name,
  im.movement_type,
  im.quantity_delta,
  im.reference_type,
  im.reference_id,
  im.note,
  im.created_at
from public.inventory_movements im
join public.products p on p.id = im.product_id
order by im.created_at desc;

-- 4) Stock adjustment history.
select id, product_id, name, delta, reason, by_name, ts
from public.stock_adjustments
order by ts desc;

-- 5) Return status and refund tracking.
select id, order_no, order_item_id, product_id, qty, status,
       refund_amount, restock, requested_ts, processed_ts
from public.order_returns
order by requested_ts desc;

-- 6) Expense and VAT summary.
select category,
       count(*) as expense_count,
       sum(amount) as total_amount,
       sum(vat_amount) as total_vat
from public.expenses
group by category
order by category;

-- 7) Historical product costs.
select p.id as product_id, p.name, pc.unit_cost, pc.qty,
       pc.effective_ts, pc.po_no, pc.source
from public.product_costs pc
join public.products p on p.id = pc.product_id
order by pc.effective_ts desc;

-- 8) Recent audit trail.
select id, user_name, action, record, ts, user_id
from public.audit_logs
order by ts desc
limit 100;

-- 9) Orphaned return lines (expected result: zero rows).
select r.id, r.order_no, r.order_item_id
from public.order_returns r
left join public.order_items oi on oi.id = r.order_item_id
where r.order_item_id is not null
  and oi.id is null;
