-- Module-test baseline SQL sample.
-- Copy this file to src/test/resources/moduletest/baseline/ and replace
-- the sample rows with real system-level preset data confirmed by the user.
--
-- Baseline SQL is for stable system data required before any suite/case runs.
-- Do not put case-specific records here.

-- Example: dictionary / workflow / system parameter preset.
-- Use idempotent SQL whenever possible.

-- insert into ${schema}.sys_dict(dict_code, dict_name, flag_del, create_time, update_time)
-- values ('MODULE_TEST_SAMPLE', 'module test sample', 0, now(), now())
-- on conflict (dict_code) do update
-- set dict_name = excluded.dict_name,
--     flag_del = 0,
--     update_time = now();

-- insert into ${schema}.sys_param(param_code, param_value, flag_del, create_time, update_time)
-- values ('MODULE_TEST_PARAM', 'sample-value', 0, now(), now())
-- on conflict (param_code) do update
-- set param_value = excluded.param_value,
--     flag_del = 0,
--     update_time = now();
