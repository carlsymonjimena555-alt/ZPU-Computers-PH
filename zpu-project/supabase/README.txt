ZPU Computers PH SQL files

Files:
- schema.sql: normalized integration schema additions (not a full database dump).
- seed.sql: optional minimal development supplier seed; does not create fake users or payments.
- migration.sql: idempotent structural migration for normalized order/purchase/inventory tables.
- queries.sql: read-only checks and reporting queries.
- migrations/: dated changes already applied to the live project (2026-12-13):
    20261213_change_tracking_and_deletion_log.sql  (updated_at + deleted_records)
    20261213_reporting_config.sql                   (reporting decisions table)
    20261213_harden_function_access.sql             (signed-out access removed, payment_pins rule)
  These are records of what the live database already has. Do not rerun them blindly.
- ../docs/source-inspection/zpu.md: what the source inspection found and what was decided.

IMPORTANT:
1. These files are based on the live schema information inspected for this project.
2. schema.sql and migration.sql are intentionally limited to the normalized integration tables.
   The existing application tables, RLS policies, and business functions are not fully exported.
3. Do not run seed.sql against production unless you intentionally want the demo supplier row.
4. Do not rerun migrations blindly against the live project; these structures already exist there.
5. For a complete portable Supabase backup, use Supabase CLI/db dump and include the complete
   schema, functions, triggers, policies, grants, and auth configuration.
