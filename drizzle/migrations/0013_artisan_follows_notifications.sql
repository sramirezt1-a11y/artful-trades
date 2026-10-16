CREATE TABLE public.artisan_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  artisan_id uuid NOT NULL REFERENCES public.artisan_workshops(user_id) ON DELETE CASCADE,
  notify boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (buyer_id, artisan_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.artisan_follows TO authenticated;
GRANT ALL ON public.artisan_follows TO service_role;
ALTER TABLE public.artisan_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own follows read" ON public.artisan_follows FOR SELECT TO authenticated USING (buyer_id = auth.uid());
CREATE POLICY "Buyer follows" ON public.artisan_follows FOR INSERT TO authenticated
  WITH CHECK (buyer_id = auth.uid() AND artisan_id <> auth.uid() AND public.has_role(auth.uid(),'buyer'));
CREATE POLICY "Own follows update" ON public.artisan_follows FOR UPDATE TO authenticated USING (buyer_id = auth.uid()) WITH CHECK (buyer_id = auth.uid());
CREATE POLICY "Own follows delete" ON public.artisan_follows FOR DELETE TO authenticated USING (buyer_id = auth.uid());

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  artisan_id uuid NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);
CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own notifications read" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own notifications update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own notifications delete" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.notify_followers_on_publish()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    INSERT INTO public.notifications (user_id, artisan_id, product_id)
    SELECT f.buyer_id, NEW.artisan_id, NEW.id FROM public.artisan_follows f
     WHERE f.artisan_id = NEW.artisan_id AND f.notify
    ON CONFLICT (user_id, product_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_notify_followers AFTER INSERT OR UPDATE OF status ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.notify_followers_on_publish();