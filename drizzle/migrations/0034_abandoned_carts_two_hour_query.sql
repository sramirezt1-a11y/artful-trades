CREATE FUNCTION public.make_abandoned_carts_pending(_inactive_hours numeric DEFAULT 2)
RETURNS TABLE(carrito_id uuid, nombre text, correo text, productos jsonb, total numeric, ultima_actividad timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.user_id, pr.full_name, a.email,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('producto_id', p.id, 'nombre', p.name, 'cantidad', c.quantity, 'precio', p.price) ORDER BY c.created_at)
      FROM public.cart_items c JOIN public.products p ON p.id = c.product_id WHERE c.user_id = a.user_id), '[]'::jsonb),
    COALESCE((SELECT sum(p.price * c.quantity) FROM public.cart_items c JOIN public.products p ON p.id = c.product_id WHERE c.user_id = a.user_id), 0),
    a.last_activity_at
  FROM public.abandoned_carts a JOIN public.profiles pr ON pr.id = a.user_id
  WHERE a.status = 'activo'
    AND a.last_activity_at <= now() - make_interval(secs => GREATEST(2, COALESCE(_inactive_hours, 2)) * 3600)
    AND a.recordatorio_enviado_at IS NULL AND a.recordatorio_reserva_id IS NULL
    AND EXISTS (SELECT 1 FROM public.cart_items c WHERE c.user_id = a.user_id)
  ORDER BY a.last_activity_at;
$$;

-- Marks one cart cycle as reminded; fails if the cart changed since it was read or was already marked.
CREATE FUNCTION public.mark_abandoned_cart_reminder_sent(_carrito_id uuid, _ultima_actividad timestamptz)
RETURNS TABLE(carrito_id uuid, recordatorio_enviado_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.abandoned_carts a SET recordatorio_enviado_at = now(), updated_at = now()
   WHERE a.user_id = _carrito_id AND a.status = 'activo' AND a.last_activity_at = _ultima_actividad
     AND a.recordatorio_enviado_at IS NULL AND a.recordatorio_reserva_id IS NULL
  RETURNING a.user_id, a.recordatorio_enviado_at;
$$;

REVOKE ALL ON FUNCTION public.make_abandoned_carts_pending(numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_abandoned_cart_reminder_sent(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.make_abandoned_carts_pending(numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_abandoned_cart_reminder_sent(uuid, timestamptz) TO service_role;