ALTER TABLE public.artisan_workshops ADD COLUMN pickup_enabled boolean NOT NULL DEFAULT false, ADD COLUMN pickup_days integer[] NOT NULL DEFAULT '{}', ADD COLUMN pickup_open text NOT NULL DEFAULT '10:00', ADD COLUMN pickup_close text NOT NULL DEFAULT '18:00', ADD COLUMN pickup_preparation_hours numeric NOT NULL DEFAULT 0;
ALTER TABLE public.order_items ADD COLUMN fulfillment_method text, ADD COLUMN fulfillment_status text, ADD COLUMN pickup_at timestamptz, ADD COLUMN pickup_workshop_name text, ADD COLUMN pickup_location text, ADD COLUMN pickup_address text, ADD COLUMN pickup_delay_seen_at timestamptz;
ALTER TABLE public.order_status_events ADD COLUMN artisan_id uuid, ADD COLUMN event_kind text, ADD COLUMN buyer_seen_at timestamptz;
CREATE INDEX order_items_pickup_idx ON public.order_items (pickup_at) WHERE fulfillment_method = 'pickup';
CREATE OR REPLACE VIEW public.public_artisans AS
 SELECT w.user_id AS artisan_id, w.workshop_name, w.bio, w.verification_status,
 w.department_code, w.province_code, w.district_code,
 d.name AS department_name, pr.name AS province_name, di.name AS district_name,
 p.full_name AS artisan_name, p.avatar_url AS avatar_path,
 w.story, w.years_experience, w.team, w.work_meaning, w.inspiration,
 w.instagram_url, w.tiktok_url, w.facebook_url, w.video_url, w.cover_image_path,
 w.pickup_enabled, w.pickup_days, w.pickup_open, w.pickup_close, w.pickup_preparation_hours
 FROM public.artisan_workshops w JOIN public.profiles p ON p.id=w.user_id
 LEFT JOIN public.ubigeo_departments d ON d.code=w.department_code
 LEFT JOIN public.ubigeo_provinces pr ON pr.code=w.province_code
 LEFT JOIN public.ubigeo_districts di ON di.code=w.district_code;
CREATE OR REPLACE FUNCTION public.validate_pickup_settings() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.pickup_preparation_hours < 0 OR NEW.pickup_preparation_hours > 8760 OR NEW.pickup_open !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' OR NEW.pickup_close !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' OR EXISTS (SELECT 1 FROM unnest(NEW.pickup_days) d WHERE d<0 OR d>6) THEN RAISE EXCEPTION 'Horario inválido'; END IF;
 IF NEW.pickup_enabled AND (cardinality(NEW.pickup_days)=0 OR NEW.pickup_open>=NEW.pickup_close OR coalesce(trim(NEW.address_line),'')='' OR NEW.district_code IS NULL) THEN RAISE EXCEPTION 'Completa la ubicación, los días y horarios del taller'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_pickup_settings BEFORE INSERT OR UPDATE ON public.artisan_workshops FOR EACH ROW EXECUTE FUNCTION public.validate_pickup_settings();
CREATE OR REPLACE FUNCTION public.validate_cart_fulfillments(_choices jsonb, _address_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c jsonb; w public.artisan_workshops; t timestamptz; local_t timestamp; n integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'buyer') THEN RAISE EXCEPTION 'Inicia sesión como comprador'; END IF;
 IF jsonb_typeof(_choices) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Modalidades inválidas'; END IF;
 SELECT count(DISTINCT p.artisan_id) INTO n FROM public.cart_items i JOIN public.products p ON p.id=i.product_id WHERE i.user_id=auth.uid();
 IF n=0 OR jsonb_array_length(_choices)<>n OR (SELECT count(DISTINCT x->>'artisan_id') FROM jsonb_array_elements(_choices) x)<>n THEN RAISE EXCEPTION 'El carrito cambió. Revisa las modalidades de cada taller'; END IF;
 FOR c IN SELECT * FROM jsonb_array_elements(_choices) LOOP
  IF NOT EXISTS (SELECT 1 FROM public.cart_items i JOIN public.products p ON p.id=i.product_id WHERE i.user_id=auth.uid() AND p.artisan_id=(c->>'artisan_id')::uuid) THEN RAISE EXCEPTION 'Taller inválido'; END IF;
  IF c->>'method'='pickup' THEN
   SELECT * INTO w FROM public.artisan_workshops WHERE user_id=(c->>'artisan_id')::uuid;
   t := (c->>'pickup_at')::timestamptz; local_t := t AT TIME ZONE 'America/Lima';
   IF NOT w.pickup_enabled OR t IS NULL OR t<=now() OR t<now()+w.pickup_preparation_hours*interval '1 hour' OR NOT (extract(dow FROM local_t)::integer=ANY(w.pickup_days)) OR local_t::time<w.pickup_open::time OR local_t::time>w.pickup_close::time THEN RAISE EXCEPTION 'El horario de recojo no está disponible. Revisa la fecha, hora y preparación'; END IF;
  ELSIF c->>'method'='delivery' THEN
   IF NOT EXISTS (SELECT 1 FROM public.addresses WHERE id=_address_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Selecciona una dirección de envío'; END IF;
  ELSE RAISE EXCEPTION 'Modalidad inválida'; END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.validate_cart_fulfillments(jsonb,uuid) FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.quote_cart_fulfillment(_address_id uuid, _choices jsonb) RETURNS TABLE(subtotal numeric, shipping numeric, total numeric, weight_kg numeric, zone text, eta text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE prov text; rank integer; r public.shipping_rates;
BEGIN
 PERFORM public.validate_cart_fulfillments(_choices,_address_id);
 SELECT coalesce(sum(p.price*i.quantity),0) INTO subtotal FROM public.cart_items i JOIN public.products p ON p.id=i.product_id WHERE i.user_id=auth.uid();
 SELECT province_code INTO prov FROM public.addresses WHERE id=_address_id AND user_id=auth.uid();
 SELECT coalesce(sum(coalesce(p.weight_kg,0.5)*i.quantity),0),max(CASE public.shipping_zone_for(prov,p.origin_province_code) WHEN 'local' THEN 1 WHEN 'regional' THEN 2 ELSE 3 END) INTO weight_kg,rank
 FROM public.cart_items i JOIN public.products p ON p.id=i.product_id JOIN jsonb_array_elements(_choices) c ON (c->>'artisan_id')::uuid=p.artisan_id AND c->>'method'='delivery' WHERE i.user_id=auth.uid();
 IF rank IS NULL THEN shipping:=0; zone:='pickup'; eta:=NULL;
 ELSE zone:=CASE rank WHEN 1 THEN 'local' WHEN 2 THEN 'regional' ELSE 'national' END; SELECT * INTO r FROM public.shipping_rates s WHERE s.zone=quote_cart_fulfillment.zone; shipping:=r.base_price+r.price_per_extra_kg*ceil(greatest(weight_kg-r.included_kg,0)); eta:=r.eta; END IF;
 total:=subtotal+shipping; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.quote_cart_fulfillment(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quote_cart_fulfillment(uuid,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.create_order_fulfillment(_address_id uuid,_payment_method text,_card_type text,_choices jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.addresses; q record; prof public.profiles; oid uuid; bad text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 PERFORM public.validate_cart_fulfillments(_choices,_address_id);
 IF _payment_method NOT IN ('card','yape','other') THEN RAISE EXCEPTION 'Método de pago inválido'; END IF;
 PERFORM 1 FROM public.cart_items WHERE user_id=auth.uid() FOR UPDATE;
 SELECT p.name INTO bad FROM public.cart_items i JOIN public.products p ON p.id=i.product_id WHERE i.user_id=auth.uid() AND (p.status<>'published' OR p.stock<i.quantity) LIMIT 1;
 IF bad IS NOT NULL THEN RAISE EXCEPTION 'Stock insuficiente para %',bad; END IF;
 SELECT * INTO q FROM public.quote_cart_fulfillment(_address_id,_choices);
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(_choices) c WHERE c->>'method'='delivery') THEN SELECT * INTO a FROM public.addresses WHERE id=_address_id AND user_id=auth.uid(); END IF;
 SELECT * INTO prof FROM public.profiles WHERE id=auth.uid();
 INSERT INTO public.orders(buyer_id,status,address_id,recipient_name,recipient_phone,ship_label,ship_address_line,ship_address_number,ship_postal_code,ship_reference,delivery_department_code,delivery_province_code,delivery_district_code,subtotal,shipping_cost,total,total_weight_kg,shipping_zone,shipping_eta,payment_method,card_type)
 VALUES(auth.uid(),'pending',a.id,prof.full_name,prof.phone,a.label,a.address_line,a.address_number,a.postal_code,a.reference,a.department_code,a.province_code,a.district_code,q.subtotal,q.shipping,q.total,q.weight_kg,q.zone,q.eta,_payment_method,CASE WHEN _payment_method='card' THEN _card_type END) RETURNING id INTO oid;
 INSERT INTO public.order_items(order_id,product_id,artisan_id,product_name,unit_price,quantity,fulfillment_method,fulfillment_status,pickup_at,pickup_workshop_name,pickup_location,pickup_address)
 SELECT oid,p.id,p.artisan_id,p.name,p.price,i.quantity,c->>'method','pending',CASE WHEN c->>'method'='pickup' THEN (c->>'pickup_at')::timestamptz END,w.workshop_name,concat_ws(', ',d.name,pr.name,de.name),CASE WHEN c->>'method'='pickup' THEN concat_ws(' ',w.address_line,w.address_number,w.reference) END
 FROM public.cart_items i JOIN public.products p ON p.id=i.product_id JOIN jsonb_array_elements(_choices) c ON (c->>'artisan_id')::uuid=p.artisan_id JOIN public.artisan_workshops w ON w.user_id=p.artisan_id LEFT JOIN public.ubigeo_districts d ON d.code=w.district_code LEFT JOIN public.ubigeo_provinces pr ON pr.code=w.province_code LEFT JOIN public.ubigeo_departments de ON de.code=w.department_code WHERE i.user_id=auth.uid();
 INSERT INTO public.order_status_events(order_id,status,note) VALUES(oid,'pending','Esperando pago'); RETURN oid;
END $$;
REVOKE ALL ON FUNCTION public.create_order_fulfillment(uuid,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_fulfillment(uuid,text,text,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.sync_fulfillment_payment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='paid' AND OLD.status='pending' THEN UPDATE public.order_items SET fulfillment_status='paid' WHERE order_id=NEW.id AND fulfillment_method IS NOT NULL; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sync_fulfillment_payment AFTER UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.sync_fulfillment_payment();
CREATE OR REPLACE FUNCTION public.artisan_update_order_status(_order_id uuid,_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cur text; method text; steps text[]; ci integer; ni integer; aggregate_status text;
BEGIN
 IF NOT public.is_order_artisan(_order_id) OR NOT public.has_role(auth.uid(),'artisan') THEN RAISE EXCEPTION 'Pedido no encontrado'; END IF;
 SELECT status::text INTO cur FROM public.orders WHERE id=_order_id FOR UPDATE;
 IF cur IN ('pending','cancelled') THEN RAISE EXCEPTION 'Cambio de estado no permitido'; END IF;
 SELECT fulfillment_method,fulfillment_status INTO method,cur FROM public.order_items WHERE order_id=_order_id AND artisan_id=auth.uid() LIMIT 1;
 IF method IS NULL THEN
  SELECT status::text INTO cur FROM public.orders WHERE id=_order_id;
  steps:=ARRAY['paid','received','preparing','ready','shipped','in_transit','delivered'];
 ELSE steps:=CASE WHEN method='pickup' THEN ARRAY['paid','received','preparing','ready','delivered'] ELSE ARRAY['paid','received','preparing','ready','shipped','in_transit','delivered'] END; END IF;
 ci:=array_position(steps,cur); ni:=array_position(steps,_status);
 IF ci IS NULL OR ni IS NULL OR ni<=ci OR (method='pickup' AND ni<>ci+1) THEN RAISE EXCEPTION 'Cambio de estado no permitido'; END IF;
 IF method IS NULL THEN UPDATE public.orders SET status=_status::public.order_status WHERE id=_order_id;
 ELSE
  UPDATE public.order_items SET fulfillment_status=_status WHERE order_id=_order_id AND artisan_id=auth.uid();
  SELECT fulfillment_status INTO aggregate_status FROM public.order_items WHERE order_id=_order_id ORDER BY CASE fulfillment_status WHEN 'paid' THEN 1 WHEN 'received' THEN 2 WHEN 'preparing' THEN 3 WHEN 'ready' THEN 4 WHEN 'shipped' THEN 5 WHEN 'in_transit' THEN 6 WHEN 'delivered' THEN 7 ELSE 0 END LIMIT 1;
  UPDATE public.orders SET status=aggregate_status::public.order_status WHERE id=_order_id;
 END IF;
 INSERT INTO public.order_status_events(order_id,status,note,artisan_id,event_kind) VALUES(_order_id,_status::public.order_status,CASE WHEN method='pickup' AND _status='ready' THEN 'Listo para recoger' ELSE NULL END,CASE WHEN method IS NOT NULL THEN auth.uid() END,CASE WHEN method='pickup' THEN 'pickup_status' END);
END $$;
CREATE OR REPLACE FUNCTION public.report_pickup_delay(_order_id uuid,_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s text;
BEGIN
 IF NOT public.has_role(auth.uid(),'artisan') OR char_length(trim(_note)) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Escribe un mensaje de 3 a 500 caracteres'; END IF;
 SELECT status::text INTO s FROM public.orders WHERE id=_order_id FOR UPDATE;
 IF s IN ('pending','cancelled','delivered','completed') OR NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=_order_id AND artisan_id=auth.uid() AND fulfillment_method='pickup' AND fulfillment_status NOT IN ('ready','delivered')) THEN RAISE EXCEPTION 'Recojo no encontrado'; END IF;
 INSERT INTO public.order_status_events(order_id,status,artisan_id,event_kind,note) VALUES(_order_id,s::public.order_status,auth.uid(),'pickup_delay',trim(_note));
END $$;
REVOKE ALL ON FUNCTION public.report_pickup_delay(uuid,text) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.report_pickup_delay(uuid,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.pickup_alerts() RETURNS TABLE(id uuid,order_id uuid,artisan_id uuid,message text,created_at timestamptz,seen boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.id,e.order_id,e.artisan_id,coalesce(e.note,'Actualización de tu recojo'),e.created_at,e.buyer_seen_at IS NOT NULL FROM public.order_status_events e JOIN public.orders o ON o.id=e.order_id WHERE o.buyer_id=auth.uid() AND e.event_kind IN ('pickup_delay','pickup_status') AND (e.event_kind='pickup_delay' OR e.status IN ('ready','delivered'))
 UNION ALL
 SELECT DISTINCT ON (i.order_id,i.artisan_id) i.id,i.order_id,i.artisan_id,'Tu pedido aún no está listo. El taller debe coordinar contigo otro horario de recojo.',i.pickup_at,i.pickup_delay_seen_at IS NOT NULL FROM public.order_items i JOIN public.orders o ON o.id=i.order_id WHERE o.buyer_id=auth.uid() AND o.status NOT IN ('pending','cancelled') AND i.fulfillment_method='pickup' AND i.pickup_at<=now() AND i.fulfillment_status NOT IN ('ready','delivered') ORDER BY created_at DESC LIMIT 30;
$$;
REVOKE ALL ON FUNCTION public.pickup_alerts() FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.pickup_alerts() TO authenticated;
CREATE OR REPLACE FUNCTION public.mark_pickup_alerts_read() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.order_status_events e SET buyer_seen_at=now() FROM public.orders o WHERE o.id=e.order_id AND o.buyer_id=auth.uid() AND e.event_kind IS NOT NULL AND e.buyer_seen_at IS NULL;
 UPDATE public.order_items i SET pickup_delay_seen_at=now() FROM public.orders o WHERE o.id=i.order_id AND o.buyer_id=auth.uid() AND i.fulfillment_method='pickup' AND i.pickup_at<=now() AND i.fulfillment_status NOT IN ('ready','delivered') AND i.pickup_delay_seen_at IS NULL;
END $$;
REVOKE ALL ON FUNCTION public.mark_pickup_alerts_read() FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.mark_pickup_alerts_read() TO authenticated;
