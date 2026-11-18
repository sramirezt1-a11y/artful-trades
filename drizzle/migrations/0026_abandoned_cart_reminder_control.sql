ALTER TABLE public.abandoned_carts ADD COLUMN recordatorio_enviado_at timestamptz, ADD COLUMN recordatorio_reserva_id uuid, ADD COLUMN recordatorio_reservado_at timestamptz;

CREATE OR REPLACE FUNCTION public.track_abandoned_cart()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := COALESCE(NEW.user_id, OLD.user_id); _items jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(jsonb_build_object('product_id', p.id, 'nombre', p.name,
           'cantidad', c.quantity, 'precio', p.price) ORDER BY c.created_at), '[]'::jsonb)
    INTO _items FROM public.cart_items c JOIN public.products p ON p.id = c.product_id
   WHERE c.user_id = _uid;
  IF _items = '[]'::jsonb THEN
    UPDATE public.abandoned_carts SET updated_at = now(), last_activity_at = now(),
      recordatorio_enviado_at = NULL, recordatorio_reserva_id = NULL, recordatorio_reservado_at = NULL WHERE user_id = _uid;
    RETURN NULL;
  END IF;
  INSERT INTO public.abandoned_carts (user_id, email, items, status, last_activity_at)
   SELECT _uid, pr.email, _items, 'activo', now() FROM public.profiles pr WHERE pr.id = _uid
  ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, items = EXCLUDED.items,
    status = 'activo', last_activity_at = now(), purchased_order_id = NULL, purchased_at = NULL, updated_at = now(),
    recordatorio_enviado_at = NULL, recordatorio_reserva_id = NULL, recordatorio_reservado_at = NULL;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.make_abandoned_carts(_inactive_hours numeric DEFAULT 24)
RETURNS TABLE(usuario_id uuid, correo text, productos jsonb, ultima_actividad timestamptz, estado text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.user_id, a.email, a.items, a.last_activity_at, a.status FROM public.abandoned_carts a
   WHERE a.status = 'activo' AND a.last_activity_at <= now() - make_interval(secs => GREATEST(24, COALESCE(_inactive_hours, 24)) * 3600)
     AND a.recordatorio_enviado_at IS NULL AND a.recordatorio_reserva_id IS NULL
     AND EXISTS (SELECT 1 FROM public.cart_items c WHERE c.user_id = a.user_id)
    ORDER BY a.last_activity_at;
$$;

CREATE FUNCTION public.reserve_abandoned_cart_reminder(_usuario_id uuid, _ultima_actividad timestamptz, _reserva_id uuid)
RETURNS TABLE(usuario_id uuid, reserva_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.abandoned_carts a SET recordatorio_reserva_id = _reserva_id,
    recordatorio_reservado_at = now(), updated_at = now()
   WHERE a.user_id = _usuario_id AND a.status = 'activo'
     AND a.last_activity_at = _ultima_actividad AND a.last_activity_at <= now() - interval '24 hours'
     AND a.recordatorio_enviado_at IS NULL AND a.recordatorio_reserva_id IS NULL AND _reserva_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.cart_items c WHERE c.user_id = a.user_id)
  RETURNING a.user_id, a.recordatorio_reserva_id;
$$;

CREATE FUNCTION public.confirm_abandoned_cart_reminder(_usuario_id uuid, _reserva_id uuid)
RETURNS TABLE(usuario_id uuid, recordatorio_enviado_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.abandoned_carts a SET recordatorio_enviado_at = COALESCE(a.recordatorio_enviado_at, now()), updated_at = now()
   WHERE a.user_id = _usuario_id AND a.recordatorio_reserva_id = _reserva_id
  RETURNING a.user_id, a.recordatorio_enviado_at;
$$;

REVOKE ALL ON FUNCTION public.reserve_abandoned_cart_reminder(uuid,timestamptz,uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.confirm_abandoned_cart_reminder(uuid,uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.make_abandoned_carts(numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.track_abandoned_cart() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_abandoned_cart_reminder(uuid,timestamptz,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_abandoned_cart_reminder(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.make_abandoned_carts(numeric) TO service_role;
COMMENT ON COLUMN public.abandoned_carts.recordatorio_reserva_id IS 'Persistent claim: do not automatically release or retry email delivery after ambiguous failures. Cart activity clears the claim.';