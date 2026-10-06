CREATE OR REPLACE FUNCTION public.create_order(_address_id uuid, _payment_method text, _card_type text DEFAULT NULL::text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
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
  -- Cart is kept until the purchase is confirmed (see mark_order_paid).
  RETURN _order;
END $function$;

CREATE OR REPLACE FUNCTION public.mark_order_paid(_order_id uuid, _provider text, _payment_id text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _buyer uuid;
BEGIN
  UPDATE public.orders SET status = 'paid', paid_at = now(), payment_provider = _provider, payment_id = _payment_id
   WHERE id = _order_id AND status = 'pending' RETURNING buyer_id INTO _buyer;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.products p SET stock = greatest(p.stock - i.quantity, 0)
    FROM public.order_items i WHERE i.order_id = _order_id AND i.product_id = p.id;
  INSERT INTO public.order_status_events (order_id, status, note) VALUES (_order_id, 'paid', 'Pago confirmado');
  DELETE FROM public.cart_items c USING public.order_items i
   WHERE c.user_id = _buyer AND i.order_id = _order_id AND i.product_id = c.product_id;
END $function$;
REVOKE EXECUTE ON FUNCTION public.mark_order_paid(uuid, text, text) FROM PUBLIC, anon, authenticated;