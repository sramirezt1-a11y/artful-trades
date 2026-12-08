CREATE TABLE public.make_artisan_order_notices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 artisan_id uuid NOT NULL,
 order_number bigint NOT NULL,
 artisan_name text NOT NULL,
 buyer_name text NOT NULL,
 products jsonb NOT NULL,
 subtotal numeric(12,2) NOT NULL,
 fulfillment_method text NOT NULL CHECK (fulfillment_method IN ('pickup','delivery')),
 pickup_at timestamptz,
 ship_address text,
 ship_reference text,
 confirmed_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','unknown','failed')),
 sent_at timestamptz,
 last_error text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (order_id, artisan_id)
);
CREATE INDEX make_artisan_order_notices_artisan_idx ON public.make_artisan_order_notices (artisan_id);
GRANT ALL ON public.make_artisan_order_notices TO service_role;
REVOKE ALL ON public.make_artisan_order_notices FROM anon, authenticated;
ALTER TABLE public.make_artisan_order_notices ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.queue_make_artisan_order_notices() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _address text; _buyer text;
BEGIN
 IF OLD.status='pending' AND NEW.status='paid' AND NEW.paid_at IS NOT NULL THEN
  BEGIN
   SELECT concat_ws(', ', nullif(trim(concat_ws(' ', NEW.ship_address_line, NEW.ship_address_number)),''), d.name, pr.name, de.name)
     INTO _address
     FROM (SELECT 1) one
     LEFT JOIN public.ubigeo_districts d ON d.code=NEW.delivery_district_code
     LEFT JOIN public.ubigeo_provinces pr ON pr.code=NEW.delivery_province_code
     LEFT JOIN public.ubigeo_departments de ON de.code=NEW.delivery_department_code;
   SELECT coalesce(nullif(trim(NEW.recipient_name),''), nullif(trim(p.full_name),''), 'Comprador AYNI') INTO _buyer
     FROM (SELECT 1) one LEFT JOIN public.profiles p ON p.id=NEW.buyer_id;
   INSERT INTO public.make_artisan_order_notices(order_id,artisan_id,order_number,artisan_name,buyer_name,products,subtotal,fulfillment_method,pickup_at,ship_address,ship_reference,confirmed_at)
   SELECT NEW.id, g.artisan_id, NEW.order_number,
     coalesce(nullif(trim(ap.full_name),''), nullif(trim(w.workshop_name),''), 'Artesano AYNI'),
     _buyer, g.products, g.subtotal, g.method,
     CASE WHEN g.method='pickup' THEN g.pickup_at END,
     CASE WHEN g.method='delivery' THEN nullif(_address,'') END,
     CASE WHEN g.method='delivery' THEN nullif(trim(NEW.ship_reference),'') END,
     NEW.paid_at
   FROM (
     SELECT i.artisan_id,
       jsonb_agg(jsonb_build_object('nombre',i.product_name,'cantidad',i.quantity) ORDER BY i.created_at, i.id) AS products,
       round(sum(i.unit_price*i.quantity),2) AS subtotal,
       CASE WHEN bool_or(i.fulfillment_method='pickup') THEN 'pickup' ELSE 'delivery' END AS method,
       min(i.pickup_at) FILTER (WHERE i.fulfillment_method='pickup') AS pickup_at
     FROM public.order_items i WHERE i.order_id=NEW.id GROUP BY i.artisan_id
   ) g
   LEFT JOIN public.profiles ap ON ap.id=g.artisan_id
   LEFT JOIN public.artisan_workshops w ON w.user_id=g.artisan_id
   ON CONFLICT (order_id, artisan_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
   -- The notice is secondary: it must never block a confirmed payment.
   RAISE WARNING 'make_artisan_order_notices: %', SQLERRM;
  END;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.queue_make_artisan_order_notices() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER queue_make_artisan_order_notices AFTER UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.queue_make_artisan_order_notices();

CREATE FUNCTION public.claim_make_artisan_order_notices(_order_id uuid) RETURNS SETOF public.make_artisan_order_notices LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 UPDATE public.make_artisan_order_notices SET status='sending'
 WHERE order_id=_order_id AND status='pending' RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.claim_make_artisan_order_notices(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_make_artisan_order_notices(uuid) TO service_role;