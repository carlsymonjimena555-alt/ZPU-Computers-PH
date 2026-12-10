-- ZPU Computers PH - optional demo seed
-- This seed is intentionally minimal and does not insert fake customers,
-- orders, payment credentials, account numbers, PINs, or inventory balances.
-- Run only in a DEVELOPMENT / SCHOOL DEMO database.
-- Existing live product and supplier data should not be overwritten.

begin;

-- Example supplier row. Change the values if you want a different demo supplier.
insert into public.suppliers (brand, contact, phone, email, address, terms, notes)
values (
  'ZPU Demo Supplier',
  'Demo Contact',
  '0000000000',
  'demo-supplier@example.test',
  'Demo Address',
  'Cash on delivery',
  'Seed record for development/testing only'
)
on conflict (brand) do nothing;

commit;

-- Add test products through your admin UI, or insert a product only after
-- confirming the exact required fields and ID-generation behavior in your project.
