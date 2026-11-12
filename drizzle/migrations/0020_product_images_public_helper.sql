CREATE OR REPLACE FUNCTION public.is_public_media(_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.products p WHERE p.status = 'published' AND (p.main_image_path = _name OR _name = ANY(p.image_paths)))
      OR EXISTS (SELECT 1 FROM public.artisan_workshops w WHERE w.cover_image_path = _name)
      OR EXISTS (SELECT 1 FROM public.profiles pr JOIN public.user_roles r ON r.user_id = pr.id AND r.role = 'artisan' WHERE pr.avatar_url = _name)
$$;
GRANT EXECUTE ON FUNCTION public.is_public_media(text) TO anon, authenticated;

DROP POLICY IF EXISTS "Public view published product media" ON storage.objects;
CREATE POLICY "Public view published product media" ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'product-images' AND public.is_public_media(name));