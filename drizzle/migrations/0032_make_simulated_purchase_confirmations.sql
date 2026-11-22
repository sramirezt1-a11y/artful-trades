CREATE TABLE public.make_purchase_confirmations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id),
 buyer_id uuid NOT NULL,
 order_number bigint NOT NULL,
 products jsonb NOT NULL,
 confirmed_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','unknown','failed')),
 sent_at timestamptz,
 last_error text,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.make_purchase_confirmations TO service_role;
REVOKE ALL ON public.make_purchase_confirmations FROM anon, authenticated;
ALTER TABLE public.make_purchase_confirmations ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.queue_make_purchase_confirmation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF OLD.status='pending' AND NEW.status='paid' AND NEW.payment_provider='demo' AND NEW.paid_at IS NOT NULL THEN
  INSERT INTO public.make_purchase_confirmations(order_id,buyer_id,order_number,products,confirmed_at)
  SELECT NEW.id,NEW.buyer_id,NEW.order_number,jsonb_agg(jsonb_build_object('nombre',i.product_name,'cantidad',i.quantity) ORDER BY i.id),NEW.paid_at
  FROM public.order_items i WHERE i.order_id=NEW.id HAVING count(*)>0
  ON CONFLICT(order_id) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.queue_make_purchase_confirmation() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER queue_make_purchase_confirmation AFTER UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.queue_make_purchase_confirmation();
CREATE FUNCTION public.claim_make_purchase_confirmation(_order_id uuid) RETURNS SETOF public.make_purchase_confirmations LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 UPDATE public.make_purchase_confirmations SET status='sending'
 WHERE order_id=_order_id AND status='pending' RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.claim_make_purchase_confirmation(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_make_purchase_confirmation(uuid) TO service_role;