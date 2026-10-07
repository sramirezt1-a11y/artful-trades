CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  artisan_id uuid NOT NULL REFERENCES public.artisan_workshops(user_id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (char_length(btrim(comment)) BETWEEN 3 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, product_id)
);
CREATE INDEX reviews_artisan_idx ON public.reviews (artisan_id, created_at DESC);

GRANT SELECT (id, order_id, product_id, artisan_id, rating, comment, created_at) ON public.reviews TO anon;
GRANT SELECT, INSERT ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read reviews" ON public.reviews FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Verified buyer creates review" ON public.reviews FOR INSERT TO authenticated
WITH CHECK (
  buyer_id = auth.uid()
  AND artisan_id <> auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.orders o JOIN public.order_items i ON i.order_id = o.id
    WHERE o.id = reviews.order_id AND o.buyer_id = auth.uid()
      AND o.status IN ('delivered','completed')
      AND i.product_id = reviews.product_id AND i.artisan_id = reviews.artisan_id
  )
);