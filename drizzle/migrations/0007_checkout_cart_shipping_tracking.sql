ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'paid';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'received';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'ready';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'in_transit';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'delivered';
COMMENT ON TYPE public.order_status IS 'pending = esperando pago. confirmed/completed are DEPRECATED: use paid/delivered.';

-- Cart
CREATE TABLE public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cart_items TO authenticated;
GRANT ALL ON public.cart_items TO service_role;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own cart" ON public.cart_items FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Configurable AYNI shipping rates
CREATE TABLE public.shipping_rates (
  zone text PRIMARY KEY CHECK (zone IN ('local','regional','national')),
  label text NOT NULL,
  base_price numeric(10,2) NOT NULL CHECK (base_price >= 0),
  included_kg numeric(6,2) NOT NULL DEFAULT 1 CHECK (included_kg >= 0),
  price_per_extra_kg numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_per_extra_kg >= 0),
  eta text NOT NULL
);
GRANT SELECT ON public.shipping_rates TO anon, authenticated;
GRANT ALL ON public.shipping_rates TO service_role;
ALTER TABLE public.shipping_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read rates" ON public.shipping_rates FOR SELECT TO anon, authenticated USING (true);

-- Orders: shipping snapshot, totals, payment, future carrier tracking
ALTER TABLE public.orders
  ADD COLUMN address_id uuid REFERENCES public.addresses(id) ON DELETE SET NULL,
  ADD COLUMN recipient_name text,
  ADD COLUMN recipient_phone text,
  ADD COLUMN ship_label text,
  ADD COLUMN ship_address_line text,
  ADD COLUMN ship_address_number text,
  ADD COLUMN ship_postal_code text,
  ADD COLUMN ship_reference text,
  ADD COLUMN subtotal numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN shipping_cost numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN total numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN total_weight_kg numeric(8,2),
  ADD COLUMN shipping_zone text,
  ADD COLUMN shipping_eta text,
  ADD COLUMN payment_method text CHECK (payment_method IN ('card','yape','other')),
  ADD COLUMN card_type text CHECK (card_type IN ('credit','debit')),
  ADD COLUMN payment_provider text,
  ADD COLUMN payment_preference_id text,
  ADD COLUMN payment_id text,
  ADD COLUMN paid_at timestamptz,
  ADD COLUMN carrier text,
  ADD COLUMN tracking_code text;

CREATE TABLE public.order_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status public.order_status NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_status_events_order_idx ON public.order_status_events(order_id, created_at);
GRANT SELECT ON public.order_status_events TO authenticated;
GRANT ALL ON public.order_status_events TO service_role;
ALTER TABLE public.order_status_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Order parties read events" ON public.order_status_events FOR SELECT TO authenticated
  USING (public.is_order_buyer(order_id) OR public.is_order_artisan(order_id) OR public.has_role(auth.uid(),'admin'));

-- Zone: same province = local, same department = regional, otherwise national
CREATE OR REPLACE FUNCTION public.shipping_zone_for(_dest_province text, _origin_province text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN
  IF _origin_province IS NULL OR _dest_province IS NULL THEN RETURN 'national'; END IF;
  IF _origin_province = _dest_province THEN RETURN 'local'; END IF;
  IF left(_origin_province, 2) = left(_dest_province, 2) THEN RETURN 'regional'; END IF;
  RETURN 'national';
END $$;

CREATE OR REPLACE FUNCTION public.quote_cart(_address_id uuid)
RETURNS TABLE(subtotal numeric, shipping numeric, total numeric, weight_kg numeric, zone text, eta text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _prov text; _sub numeric; _w numeric; _rank int; _zone text; r public.shipping_rates;
BEGIN
  SELECT province_code INTO _prov FROM public.addresses WHERE id = _address_id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Dirección no encontrada'; END IF;
  SELECT COALESCE(sum(p.price * c.quantity),0), COALESCE(sum(COALESCE(p.weight_kg,0.5) * c.quantity),0),
         COALESCE(max(CASE public.shipping_zone_for(_prov, p.origin_province_code) WHEN 'local' THEN 1 WHEN 'regional' THEN 2 ELSE 3 END),1)
    INTO _sub, _w, _rank
    FROM public.cart_items c JOIN public.products p ON p.id = c.product_id
   WHERE c.user_id = auth.uid() AND p.status = 'published';
  _zone := CASE _rank WHEN 1 THEN 'local' WHEN 2 THEN 'regional' ELSE 'national' END;
  SELECT * INTO r FROM public.shipping_rates WHERE shipping_rates.zone = _zone;
  subtotal := _sub; weight_kg := _w; zone := _zone; eta := r.eta;
  shipping := CASE WHEN _sub = 0 THEN 0 ELSE r.base_price + r.price_per_extra_kg * ceil(greatest(_w - r.included_kg, 0)) END;
  total := subtotal + shipping;
  RETURN NEXT;
END $$;

CREATE OR REPLACE FUNCTION public.create_order(_address_id uuid, _payment_method text, _card_type text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _a public.addresses; _q record; _order uuid; _bad text; _prof public.profiles;
BEGIN
  IF _payment_method NOT IN ('card','yape','other') THEN RAISE EXCEPTION 'Método de pago inválido'; END IF;
  SELECT * INTO _a FROM public.addresses WHERE id = _address_id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Dirección no encontrada'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.cart_items WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'Tu carrito está vacío'; END IF;
  SELECT p.name INTO _bad FROM public.cart_items c JOIN public.products p ON p.id = c.product_id
   WHERE c.user_id = auth.uid() AND (p.status <> 'published' OR p.stock < c.quantity) LIMIT 1;
  IF _bad IS NOT NULL THEN RAISE EXCEPTION 'Stock insuficiente para %', _bad; END IF;
  SELECT * INTO _q FROM public.quote_cart(_address_id);
  SELECT * INTO _prof FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.orders (buyer_id, status, address_id, recipient_name, recipient_phone, ship_label, ship_address_line,
    ship_address_number, ship_postal_code, ship_reference, delivery_department_code, delivery_province_code, delivery_district_code,
    subtotal, shipping_cost, total, total_weight_kg, shipping_zone, shipping_eta, payment_method, card_type)
  VALUES (auth.uid(), 'pending', _a.id, _prof.full_name, _prof.phone, _a.label, _a.address_line, _a.address_number, _a.postal_code,
    _a.reference, _a.department_code, _a.province_code, _a.district_code, _q.subtotal, _q.shipping, _q.total, _q.weight_kg, _q.zone, _q.eta,
    _payment_method, CASE WHEN _payment_method = 'card' THEN _card_type END)
  RETURNING id INTO _order;
  INSERT INTO public.order_items (order_id, product_id, artisan_id, product_name, unit_price, quantity)
  SELECT _order, p.id, p.artisan_id, p.name, p.price, c.quantity
    FROM public.cart_items c JOIN public.products p ON p.id = c.product_id WHERE c.user_id = auth.uid();
  INSERT INTO public.order_status_events (order_id, status, note) VALUES (_order, 'pending', 'Esperando pago');
  DELETE FROM public.cart_items WHERE user_id = auth.uid();
  RETURN _order;
END $$;

-- Only the server (after the payment provider confirms) may call this
CREATE OR REPLACE FUNCTION public.mark_order_paid(_order_id uuid, _provider text, _payment_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.orders SET status = 'paid', paid_at = now(), payment_provider = _provider, payment_id = _payment_id
   WHERE id = _order_id AND status = 'pending';
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.products p SET stock = greatest(p.stock - i.quantity, 0)
    FROM public.order_items i WHERE i.order_id = _order_id AND i.product_id = p.id;
  INSERT INTO public.order_status_events (order_id, status, note) VALUES (_order_id, 'paid', 'Pago confirmado por la pasarela');
END $$;
REVOKE EXECUTE ON FUNCTION public.mark_order_paid(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_order_paid(uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.artisan_update_order_status(_order_id uuid, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _cur text;
BEGIN
  IF NOT public.is_order_artisan(_order_id) THEN RAISE EXCEPTION 'Pedido no encontrado'; END IF;
  SELECT status::text INTO _cur FROM public.orders WHERE id = _order_id;
  IF NOT ((_cur = 'paid' AND _status = 'received') OR (_cur = 'received' AND _status = 'preparing')
       OR (_cur = 'preparing' AND _status = 'ready') OR (_cur = 'ready' AND _status = 'shipped')) THEN
    RAISE EXCEPTION 'Cambio de estado no permitido';
  END IF;
  EXECUTE 'UPDATE public.orders SET status = $1::public.order_status WHERE id = $2' USING _status, _order_id;
  EXECUTE 'INSERT INTO public.order_status_events (order_id, status) VALUES ($1, $2::public.order_status)' USING _order_id, _status;
END $$;