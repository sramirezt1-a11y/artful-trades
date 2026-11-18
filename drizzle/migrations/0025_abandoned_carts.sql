CREATE TABLE public.abandoned_carts (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'activo' CHECK (status IN ('activo','comprado')),
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  purchased_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  purchased_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.abandoned_carts TO service_role;
ALTER TABLE public.abandoned_carts ENABLE ROW LEVEL SECURITY;
CREATE INDEX abandoned_carts_status_activity_idx ON public.abandoned_carts (status, last_activity_at);

CREATE OR REPLACE FUNCTION public.track_abandoned_cart()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := COALESCE(NEW.user_id, OLD.user_id); _items jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(jsonb_build_object('product_id', p.id, 'nombre', p.name,
           'cantidad', c.quantity, 'precio', p.price) ORDER BY c.created_at), '[]'::jsonb)
    INTO _items FROM public.cart_items c JOIN public.products p ON p.id = c.product_id
   WHERE c.user_id = _uid;
  IF _items = '[]'::jsonb THEN
    -- cart emptied (e.g. after payment): keep last snapshot and status
    UPDATE public.abandoned_carts SET updated_at = now() WHERE user_id = _uid;
    RETURN NULL;
  END IF;
  INSERT INTO public.abandoned_carts (user_id, email, items, status, last_activity_at)
  SELECT _uid, pr.email, _items, 'activo', now() FROM public.profiles pr WHERE pr.id = _uid
  ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, items = EXCLUDED.items,
    status = 'activo', last_activity_at = now(), purchased_order_id = NULL, purchased_at = NULL, updated_at = now();
  RETURN NULL;
END $$;

CREATE TRIGGER cart_items_track_abandoned
AFTER INSERT OR UPDATE OR DELETE ON public.cart_items
FOR EACH ROW EXECUTE FUNCTION public.track_abandoned_cart();

CREATE OR REPLACE FUNCTION public.mark_abandoned_cart_purchased()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.paid_at IS NOT NULL AND OLD.paid_at IS NULL THEN
    UPDATE public.abandoned_carts SET status = 'comprado', purchased_order_id = NEW.id,
      purchased_at = NEW.paid_at, updated_at = now()
     WHERE user_id = NEW.buyer_id AND status = 'activo';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER orders_mark_abandoned_cart_purchased
AFTER UPDATE OF paid_at ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.mark_abandoned_cart_purchased();

CREATE OR REPLACE FUNCTION public.make_abandoned_carts(_inactive_hours numeric DEFAULT 24)
RETURNS TABLE(usuario_id uuid, correo text, productos jsonb, ultima_actividad timestamptz, estado text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT user_id, email, items, last_activity_at, status FROM public.abandoned_carts
   WHERE status = 'activo' AND last_activity_at <= now() - make_interval(secs => _inactive_hours * 3600)
   ORDER BY last_activity_at;
$$;
REVOKE ALL ON FUNCTION public.make_abandoned_carts(numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.make_abandoned_carts(numeric) TO service_role;
REVOKE ALL ON FUNCTION public.track_abandoned_cart() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_abandoned_cart_purchased() FROM PUBLIC, anon, authenticated;