-- Migration 20261113000200: remove the separate Malaysian (MTA test) score from the built-in v0's record.
--
-- The retraining notebook no longer scores models on a separate MTA test split: MTA is treated like any other new
-- photos, and the Models page shows each version's overall accuracy only. The first retraining run had merged
-- mta_test_map50 / mta_test_format / mta_test_revision into v0's manifest; those keys are removed. Data only.
update public.model_versions
   set manifest = manifest - 'mta_test_map50' - 'mta_test_format' - 'mta_test_revision'
 where version = 'v0'
   and manifest ?| array['mta_test_map50', 'mta_test_format', 'mta_test_revision'];
