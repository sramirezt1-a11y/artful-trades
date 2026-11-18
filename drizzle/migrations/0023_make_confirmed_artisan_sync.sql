ALTER TABLE public.make_order_deliveries DROP CONSTRAINT make_order_deliveries_order_id_key;
ALTER TABLE public.make_order_deliveries ADD COLUMN artisan_id uuid REFERENCES public.profiles(id);
CREATE UNIQUE INDEX make_order_artisan_unique ON public.make_order_deliveries(order_id,artisan_id) WHERE is_test=false;
CREATE TABLE public.make_sync_settings (id boolean PRIMARY KEY DEFAULT true CHECK(id), enabled boolean NOT NULL DEFAULT false);
GRANT ALL ON public.make_sync_settings TO service_role;
ALTER TABLE public.make_sync_settings ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.queue_make_confirmed_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='paid' AND OLD.status='pending' AND EXISTS(SELECT 1 FROM public.make_sync_settings WHERE id=true AND enabled) THEN
 INSERT INTO public.make_order_deliveries(event_key,order_id,artisan_id,payload)
 SELECT NEW.id::text||':'||i.artisan_id::text,NEW.id,i.artisan_id,jsonb_build_object('pedido_id',NEW.id,'fecha',NEW.paid_at,'estado','Pago confirmado','artesano_nombre',p.full_name,'artesano_correo',p.email)
 FROM (SELECT DISTINCT artisan_id FROM public.order_items WHERE order_id=NEW.id) i JOIN public.profiles p ON p.id=i.artisan_id
 ON CONFLICT(event_key) DO NOTHING;
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.queue_make_confirmed_order() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER queue_make_confirmed AFTER UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.queue_make_confirmed_order();
CREATE FUNCTION public.make_order_current_state(_order_id uuid,_artisan_id uuid) RETURNS TABLE(pedido_id uuid,fecha timestamptz,estado text,artesano_nombre text,artesano_correo text,sin_gestionar boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT o.id,o.paid_at,coalesce(min(i.fulfillment_status),o.status::text),p.full_name,p.email,
 o.status::text NOT IN ('pending','cancelled','delivered','completed') AND bool_and(coalesce(i.fulfillment_status,o.status::text) IN ('paid','confirmed'))
 FROM public.orders o JOIN public.order_items i ON i.order_id=o.id JOIN public.profiles p ON p.id=i.artisan_id
 WHERE o.id=_order_id AND i.artisan_id=_artisan_id AND o.paid_at IS NOT NULL
 AND EXISTS(SELECT 1 FROM public.make_order_deliveries d WHERE d.order_id=o.id AND d.artisan_id=i.artisan_id AND NOT d.is_test)
 GROUP BY o.id,p.id;
$$;
REVOKE ALL ON FUNCTION public.make_order_current_state(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.make_order_current_state(uuid,uuid) TO service_role;