ALTER TABLE public.make_sync_settings ADD COLUMN enabled_at timestamptz;
CREATE OR REPLACE FUNCTION public.queue_make_confirmed_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='paid' AND OLD.status='pending' AND NEW.paid_at IS NOT NULL AND EXISTS(SELECT 1 FROM public.make_sync_settings WHERE id=true AND enabled AND enabled_at IS NOT NULL AND NEW.created_at >= enabled_at AND NEW.paid_at >= enabled_at) THEN
 INSERT INTO public.make_order_deliveries(event_key,order_id,artisan_id,payload)
 SELECT NEW.id::text||':'||i.artisan_id::text,NEW.id,i.artisan_id,jsonb_build_object('pedido_id',NEW.id,'evento_id',NEW.id::text||':'||i.artisan_id::text,'artesano_id',i.artisan_id,'artesano_nombre',p.full_name,'artesano_correo',p.email,'fecha',NEW.paid_at,'estado','Pago confirmado')
 FROM (SELECT DISTINCT artisan_id FROM public.order_items WHERE order_id=NEW.id) i JOIN public.profiles p ON p.id=i.artisan_id
 ON CONFLICT(event_key) DO NOTHING;
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.queue_make_confirmed_order() FROM PUBLIC,anon,authenticated;