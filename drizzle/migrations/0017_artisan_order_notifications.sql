CREATE TABLE public.artisan_order_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id uuid NOT NULL REFERENCES public.artisan_workshops(user_id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL UNIQUE REFERENCES public.order_items(id) ON DELETE CASCADE,
  order_number bigint NOT NULL,
  product_name text NOT NULL,
  quantity integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
GRANT SELECT ON public.artisan_order_notifications TO authenticated;
GRANT UPDATE (read_at) ON public.artisan_order_notifications TO authenticated;
GRANT ALL ON public.artisan_order_notifications TO service_role;
ALTER TABLE public.artisan_order_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Artisans read own order notifications" ON public.artisan_order_notifications
  FOR SELECT TO authenticated
  USING (artisan_id = auth.uid() AND public.has_role(auth.uid(), 'artisan'));
CREATE POLICY "Artisans mark own order notifications read" ON public.artisan_order_notifications
  FOR UPDATE TO authenticated
  USING (artisan_id = auth.uid() AND public.has_role(auth.uid(), 'artisan'))
  WITH CHECK (artisan_id = auth.uid() AND public.has_role(auth.uid(), 'artisan'));
CREATE INDEX artisan_order_notifications_artisan_created_idx
  ON public.artisan_order_notifications (artisan_id, created_at DESC);
CREATE OR REPLACE FUNCTION public.notify_artisans_on_demo_order_paid()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'paid' AND OLD.status = 'pending' AND NEW.payment_provider = 'demo' THEN
    INSERT INTO public.artisan_order_notifications
      (artisan_id, order_id, order_item_id, order_number, product_name, quantity)
    SELECT i.artisan_id, NEW.id, i.id, NEW.order_number, i.product_name, i.quantity
      FROM public.order_items i
     WHERE i.order_id = NEW.id
    ON CONFLICT (order_item_id) DO NOTHING;
  END IF;
  RETURN NEW;
END
$function$;
CREATE TRIGGER trg_notify_artisans_on_demo_order_paid
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_artisans_on_demo_order_paid();