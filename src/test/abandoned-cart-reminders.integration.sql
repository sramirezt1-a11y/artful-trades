-- Run with psql, ON_ERROR_STOP=1. All fixture changes are rolled back; no emails or orders are created.
BEGIN;
CREATE TEMP TABLE reminder_fixture AS
SELECT c.id AS cart_item_id, c.user_id FROM public.cart_items c LIMIT 1;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM reminder_fixture) THEN RAISE EXCEPTION 'A real cart is required for transactional verification'; END IF;
END $$;

UPDATE public.abandoned_carts a SET status = 'activo', last_activity_at = now() - interval '23 hours',
 recordatorio_enviado_at = NULL, recordatorio_reserva_id = NULL, recordatorio_reservado_at = NULL
FROM reminder_fixture f WHERE a.user_id = f.user_id;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.make_abandoned_carts(24) a JOIN reminder_fixture f ON f.user_id = a.usuario_id)
  THEN RAISE EXCEPTION '23 hours must not qualify'; END IF;
END $$;

UPDATE public.abandoned_carts a SET last_activity_at = now() - interval '24 hours'
FROM reminder_fixture f WHERE a.user_id = f.user_id;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.make_abandoned_carts(24) a JOIN reminder_fixture f ON f.user_id = a.usuario_id)
  THEN RAISE EXCEPTION '24 hours must qualify'; END IF;
END $$;

DO $$ DECLARE n integer; BEGIN
  SELECT count(*) INTO n FROM public.reserve_abandoned_cart_reminder(
    (SELECT user_id FROM reminder_fixture), now() - interval '25 hours', '11111111-1111-4111-8111-111111111111');
  IF n <> 0 THEN RAISE EXCEPTION 'Stale activity must not reserve'; END IF;
END $$;

DO $$ DECLARE n integer; BEGIN
  SELECT count(*) INTO n FROM public.reserve_abandoned_cart_reminder(
    (SELECT user_id FROM reminder_fixture), now() - interval '24 hours', '11111111-1111-4111-8111-111111111111');
  IF n <> 1 THEN RAISE EXCEPTION 'First reservation must succeed'; END IF;
  SELECT count(*) INTO n FROM public.reserve_abandoned_cart_reminder(
    (SELECT user_id FROM reminder_fixture), now() - interval '24 hours', '22222222-2222-4222-8222-222222222222');
  IF n <> 0 THEN RAISE EXCEPTION 'Duplicate reservation must fail'; END IF;
  IF EXISTS (SELECT 1 FROM public.make_abandoned_carts(24) a JOIN reminder_fixture f ON f.user_id = a.usuario_id)
  THEN RAISE EXCEPTION 'Reserved carts must not be listed'; END IF;
END $$;

DO $$ DECLARE n integer; sent timestamptz; repeated timestamptz; BEGIN
  SELECT count(*) INTO n FROM public.confirm_abandoned_cart_reminder(
    (SELECT user_id FROM reminder_fixture), '22222222-2222-4222-8222-222222222222');
  IF n <> 0 THEN RAISE EXCEPTION 'Wrong token must not confirm'; END IF;
  SELECT recordatorio_enviado_at INTO sent FROM public.confirm_abandoned_cart_reminder(
    (SELECT user_id FROM reminder_fixture), '11111111-1111-4111-8111-111111111111');
  SELECT recordatorio_enviado_at INTO repeated FROM public.confirm_abandoned_cart_reminder(
    (SELECT user_id FROM reminder_fixture), '11111111-1111-4111-8111-111111111111');
  IF sent IS NULL OR sent <> repeated THEN RAISE EXCEPTION 'Confirmation must be idempotent'; END IF;
  IF EXISTS (SELECT 1 FROM public.make_abandoned_carts(24) a JOIN reminder_fixture f ON f.user_id = a.usuario_id)
  THEN RAISE EXCEPTION 'Sent carts must not be listed'; END IF;
END $$;

UPDATE public.cart_items SET quantity = quantity WHERE id = (SELECT cart_item_id FROM reminder_fixture);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.abandoned_carts a JOIN reminder_fixture f ON f.user_id = a.user_id
    WHERE a.recordatorio_enviado_at IS NULL AND a.recordatorio_reserva_id IS NULL
      AND a.recordatorio_reservado_at IS NULL AND a.last_activity_at = now())
  THEN RAISE EXCEPTION 'Cart activity must reset reminder control'; END IF;
END $$;

DO $$ DECLARE n integer; BEGIN
  SELECT count(*) INTO n FROM public.confirm_abandoned_cart_reminder(
    (SELECT user_id FROM reminder_fixture), '11111111-1111-4111-8111-111111111111');
  IF n <> 0 THEN RAISE EXCEPTION 'Old token must fail after cart activity'; END IF;
  IF has_function_privilege('anon', 'public.reserve_abandoned_cart_reminder(uuid,timestamptz,uuid)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.confirm_abandoned_cart_reminder(uuid,uuid)', 'EXECUTE')
  THEN RAISE EXCEPTION 'Reminder operations must remain service-only'; END IF;
END $$;
ROLLBACK;