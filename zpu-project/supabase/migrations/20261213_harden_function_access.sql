-- ZPU Computers PH - security hardening
-- Applied to the live project on 2026-12-13 (migration: harden_anon_function_access_and_payment_pins).
-- Kept public on purpose: is_admin(), is_staff() (used by access policies) and
-- mobile_available() (the sign-up form calls it before the account exists).

revoke execute on function public.auto_advance_orders() from public, anon;
revoke execute on function public.cancel_my_order(bigint) from public, anon;
revoke execute on function public.confirm_my_order_received(bigint) from public, anon;
revoke execute on function public.has_payment_pin() from public, anon;
revoke execute on function public.place_order(text, text, text, text, text, jsonb, text, text, text) from public, anon;
revoke execute on function public.request_return(bigint, integer, text) from public, anon;

grant execute on function public.auto_advance_orders() to authenticated;
grant execute on function public.cancel_my_order(bigint) to authenticated;
grant execute on function public.confirm_my_order_received(bigint) to authenticated;
grant execute on function public.has_payment_pin() to authenticated;
grant execute on function public.place_order(text, text, text, text, text, jsonb, text, text, text) to authenticated;
grant execute on function public.request_return(bigint, integer, text) to authenticated;

-- payment_pins: PINs are only handled by place_order; make "no direct access" explicit
drop policy if exists "no direct access to pins" on public.payment_pins;
create policy "no direct access to pins" on public.payment_pins
  as restrictive for all to anon, authenticated
  using (false) with check (false);
