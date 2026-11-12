CREATE OR REPLACE FUNCTION public.is_published_product(_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.products WHERE id = _id AND status = 'published')
$$;
GRANT EXECUTE ON FUNCTION public.is_published_product(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Public read reviews" ON public.reviews;
CREATE POLICY "Public read reviews of published products" ON public.reviews FOR SELECT TO anon, authenticated
USING (public.is_published_product(product_id));
CREATE POLICY "Buyers read own reviews" ON public.reviews FOR SELECT TO authenticated
USING (buyer_id = (select auth.uid()));
CREATE POLICY "Artisans read reviews of their products" ON public.reviews FOR SELECT TO authenticated
USING (artisan_id = (select auth.uid()));