# ZPU Computers PH - source inspection

Inspected: 2026-12-13, live Supabase project "ZPU Computers PH" (ap-southeast-1) and this repository.
Note: the live database has no `org_zpu` schema. Everything lives in `public`. The live database
already has costs (`product_costs`, `order_items.unit_cost`), VAT (generated columns on
`order_items`), returns (`order_returns`) and timestamps (epoch-ms `ts` columns, plus the new
`updated_at`). Timestamps are not on every table.

## The nine decisions

| # | Topic | Decision | Evidence / status |
|---|-------|----------|-------------------|
| 1 | Organization code | `ZPU` | Confirmed by owner 2026-12-13 |
| 2 | Currency | PHP (peso) | Confirmed by owner. Apps show prices with the peso sign |
| 3 | Tax | Prices include 12% VAT | `order_items.net_amount` / `vat_amount` are computed as total / 1.12. Manager app shows "VAT (12% included)" |
| 4 | "Out for delivery" | Kept as its own status, not mapped to Processing | Real status in `orders` and `order_updates`; both apps use it. Statuses outside Pending, Processing, Out for delivery, Completed, Cancelled go to quarantine. Confirmed by owner |
| 5 | Line identity | `order_items.id` (stable). `order_no` + `line_no` is unique but secondary | `sync_order_items` upserts by (order_no, line_no) and deletes lines beyond the new count |
| 6 | Changes and deletes | `orders.updated_at`, `purchase_orders.updated_at`, and the `deleted_records` log | Added 2026-12-13. Gaps: edits to `order_items` lines are not timestamped; deletions before 2026-12-13 were not logged |
| 7 | Sales channel | `online` | Confirmed by owner. Revisit if in-store orders are added |
| 8 | Build-service jobs | Out of scope | `public.jobs` has 0 rows |
| 9 | Purchase-order items | JSON shape `{q, pid, cost, name}`; `cost` is the unit purchase cost | Also normalized in `purchase_order_items`; `purchase_orders.extra` can hold `{refund}` |

The decisions are stored in `public.reporting_config`.

## Open items

- Live app test: place and update a real order in both apps (owner).
- Real-token test (owner).
- Purchase order 5005 is Completed but has no expense row (5001, 5002, 5004 do). Cause not yet checked:
  expenses are created when a purchase order reaches "Received".
- `mobile_available()` stays public because sign-up calls it before the account exists.
- Leaked-password protection is off (needs a paid Supabase plan).

## Changes made on 2026-12-13

See `zpu-project/supabase/migrations/`. Checksums (sha256) of those files are in `CHECKSUMS.txt` next to this file.
