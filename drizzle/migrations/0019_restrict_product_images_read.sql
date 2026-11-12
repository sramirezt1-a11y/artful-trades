DROP POLICY IF EXISTS "Anyone can view product images" ON storage.objects;

CREATE POLICY "Owners view own product images" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Public view published product media" ON storage.objects FOR SELECT TO anon, authenticated
USING (
  bucket_id = 'product-images' AND (
    EXISTS (SELECT 1 FROM public.products p WHERE p.status = 'published' AND (p.main_image_path = storage.objects.name OR storage.objects.name = ANY(p.image_paths)))
    OR EXISTS (SELECT 1 FROM public.artisan_workshops w WHERE w.cover_image_path = storage.objects.name)
    OR EXISTS (SELECT 1 FROM public.profiles pr JOIN public.user_roles r ON r.user_id = pr.id AND r.role = 'artisan' WHERE pr.avatar_url = storage.objects.name)
  )
);