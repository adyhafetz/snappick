-- Migration 20261124000700: remove the test-only helper from migration 20261018000100.
-- Nothing in functions, scripts, supabase/tests or the apps calls it.
drop function if exists public.set_pickup_claimed_at_for_test(uuid, timestamptz);
