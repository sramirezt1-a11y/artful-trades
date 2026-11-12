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
 INSERT INTO public.order_status_events(order_id,status,note,artisan_id,event_kind) VALUES(_order_id,_status::public.order_status,CASE WHEN method='pickup' AND _status='ready' THEN 'Listo para recoger' ELSE NULL END,auth.uid(),CASE WHEN method='pickup' THEN 'pickup_status' ELSE 'status_change' END);
END $$;

CREATE OR REPLACE FUNCTION public.pickup_alerts() RETURNS TABLE(id uuid,order_id uuid,artisan_id uuid,message text,created_at timestamptz,seen boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.id,e.order_id,e.artisan_id,
  CASE WHEN e.event_kind='pickup_delay' THEN coalesce(e.note,'Actualización de tu recojo')
  ELSE 'Pedido #'||o.order_number||': '||CASE e.status::text
    WHEN 'paid' THEN 'Pago confirmado' WHEN 'received' THEN 'Pedido recibido' WHEN 'preparing' THEN 'En preparación'
    WHEN 'ready' THEN CASE WHEN e.event_kind='pickup_status' THEN 'Listo para recoger' ELSE 'Listo para envío' END
    WHEN 'shipped' THEN 'Enviado' WHEN 'in_transit' THEN 'En camino' WHEN 'delivered' THEN 'Entregado'
    WHEN 'cancelled' THEN 'Cancelado' ELSE e.status::text END END,
  e.created_at,e.buyer_seen_at IS NOT NULL
 FROM public.order_status_events e JOIN public.orders o ON o.id=e.order_id
 WHERE o.buyer_id=auth.uid() AND e.event_kind IN ('pickup_delay','pickup_status','status_change')
 UNION ALL
 SELECT DISTINCT ON (i.order_id,i.artisan_id) i.id,i.order_id,i.artisan_id,'Tu pedido aún no está listo. El taller debe coordinar contigo otro horario de recojo.',i.pickup_at,i.pickup_delay_seen_at IS NOT NULL FROM public.order_items i JOIN public.orders o ON o.id=i.order_id WHERE o.buyer_id=auth.uid() AND o.status NOT IN ('pending','cancelled') AND i.fulfillment_method='pickup' AND i.pickup_at<=now() AND i.fulfillment_status NOT IN ('ready','delivered') ORDER BY created_at DESC LIMIT 30;
$$;
REVOKE ALL ON FUNCTION public.pickup_alerts() FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.pickup_alerts() TO authenticated;