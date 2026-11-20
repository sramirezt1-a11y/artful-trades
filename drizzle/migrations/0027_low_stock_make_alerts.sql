CREATE TABLE public.stock_alert_cycles (
 product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
 alerted boolean NOT NULL DEFAULT false
);
GRANT ALL ON public.stock_alert_cycles TO service_role;
ALTER TABLE public.stock_alert_cycles ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.stock_alert_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 artisan_id uuid NOT NULL,
 product_name text NOT NULL,
 stock integer NOT NULL CHECK (stock BETWEEN 0 AND 3),
 created_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed','unknown')),
 sent_at timestamptz,
 last_error text,
 UNIQUE (order_id, product_id)
);
GRANT ALL ON public.stock_alert_deliveries TO service_role;
ALTER TABLE public.stock_alert_deliveries ENABLE ROW LEVEL SECURITY;
CREATE INDEX stock_alert_pending_idx ON public.stock_alert_deliveries(order_id) WHERE status = 'pending';
CREATE FUNCTION public.reset_stock_alert_cycle() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NEW.stock > 3 THEN
  INSERT INTO public.stock_alert_cycles(product_id,alerted) VALUES(NEW.id,false)
  ON CONFLICT(product_id) DO UPDATE SET alerted=false;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.reset_stock_alert_cycle() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER reset_low_stock_cycle AFTER UPDATE OF stock ON public.products
 FOR EACH ROW WHEN (OLD.stock IS DISTINCT FROM NEW.stock) EXECUTE FUNCTION public.reset_stock_alert_cycle();
CREATE FUNCTION public.queue_paid_low_stock_alerts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record; reserved uuid;
BEGIN
 IF OLD.status <> 'pending' OR NEW.status <> 'paid' OR NEW.paid_at IS NULL THEN RETURN NEW; END IF;
 -- Deferred until the payment transaction has finished decrementing every product.
 FOR p IN SELECT pr.id,pr.artisan_id,pr.name,pr.stock FROM public.products pr
  WHERE pr.id IN (SELECT i.product_id FROM public.order_items i WHERE i.order_id=NEW.id)
  ORDER BY pr.id FOR UPDATE
 LOOP
  IF p.stock <= 3 THEN
   reserved := NULL;
   INSERT INTO public.stock_alert_cycles(product_id,alerted) VALUES(p.id,true)
   ON CONFLICT(product_id) DO UPDATE SET alerted=true WHERE NOT stock_alert_cycles.alerted
   RETURNING product_id INTO reserved;
   IF reserved IS NOT NULL THEN
    INSERT INTO public.stock_alert_deliveries(product_id,order_id,artisan_id,product_name,stock)
     VALUES(p.id,NEW.id,p.artisan_id,p.name,p.stock) ON CONFLICT(order_id,product_id) DO NOTHING;
   END IF;
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.queue_paid_low_stock_alerts() FROM PUBLIC, anon, authenticated;
CREATE CONSTRAINT TRIGGER queue_paid_stock_alerts AFTER UPDATE ON public.orders
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
 WHEN (OLD.status = 'pending' AND NEW.status = 'paid') EXECUTE FUNCTION public.queue_paid_low_stock_alerts();
CREATE FUNCTION public.claim_stock_alerts(_order_id uuid DEFAULT NULL)
 RETURNS SETOF public.stock_alert_deliveries LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 UPDATE public.stock_alert_deliveries SET status='sending'
 WHERE id IN (SELECT id FROM public.stock_alert_deliveries
  WHERE status='pending' AND (_order_id IS NULL OR order_id=_order_id)
  ORDER BY created_at LIMIT 20 FOR UPDATE SKIP LOCKED)
 RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.claim_stock_alerts(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_stock_alerts(uuid) TO service_role;