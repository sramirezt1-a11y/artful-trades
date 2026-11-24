CREATE TABLE public.abandoned_cart_test_accounts (user_id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.abandoned_cart_test_accounts TO service_role;
ALTER TABLE public.abandoned_cart_test_accounts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.make_abandoned_carts_pending(_inactive_hours numeric DEFAULT 2)
RETURNS TABLE(carrito_id uuid, nombre text, correo text, productos jsonb, total numeric, ultima_actividad timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.user_id, pr.full_name, a.email,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('producto_id', p.id, 'nombre', p.name, 'cantidad', c.quantity, 'precio', p.price) ORDER BY c.created_at)
      FROM public.cart_items c JOIN public.products p ON p.id = c.product_id WHERE c.user_id = a.user_id), '[]'::jsonb),
    COALESCE((SELECT sum(p.price * c.quantity) FROM public.cart_items c JOIN public.products p ON p.id = c.product_id WHERE c.user_id = a.user_id), 0),
    a.last_activity_at
  FROM public.abandoned_carts a JOIN public.profiles pr ON pr.id = a.user_id
  WHERE a.status = 'activo'
    AND a.last_activity_at <= now() - CASE
      WHEN EXISTS (SELECT 1 FROM public.abandoned_cart_test_accounts t WHERE t.user_id = a.user_id) THEN interval '1 minute'
      ELSE make_interval(secs => GREATEST(2, COALESCE(_inactive_hours, 2)) * 3600) END
    AND a.recordatorio_enviado_at IS NULL AND a.recordatorio_reserva_id IS NULL
    AND EXISTS (SELECT 1 FROM public.cart_items c WHERE c.user_id = a.user_id)
  ORDER BY a.last_activity_at;
$$;
REVOKE ALL ON FUNCTION public.make_abandoned_carts_pending(numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.make_abandoned_carts_pending(numeric) TO service_role;