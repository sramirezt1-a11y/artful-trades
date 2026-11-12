REVOKE SELECT ON public.reviews FROM anon, authenticated;
GRANT SELECT (id, order_id, product_id, artisan_id, rating, comment, created_at, buyer_display) ON public.reviews TO anon, authenticated;