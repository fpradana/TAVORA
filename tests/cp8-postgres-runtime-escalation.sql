-- Run as tavora_runtime (direct login): the runtime role must not escalate.
DO $$
DECLARE r RECORD;
BEGIN
  SELECT rolsuper, rolbypassrls INTO r FROM pg_roles WHERE rolname = current_user;
  IF r.rolsuper OR r.rolbypassrls THEN RAISE EXCEPTION 'Runtime role is superuser/bypassrls'; END IF;
  BEGIN
    EXECUTE 'SET ROLE tavora_dev';
    RAISE EXCEPTION 'Runtime role escalated to tavora_dev';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
\echo CP8 runtime role escalation checks passed.
