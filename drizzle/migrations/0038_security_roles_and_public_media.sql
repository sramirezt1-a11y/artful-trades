DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE roles && array['public','anon']::name[] AND concat(qual,' ',with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') THEN
    RAISE EXCEPTION 'a policy that calls has_role still applies to anon';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
      AND (auth.uid() IS NULL OR _user_id = auth.uid())
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_public_media(_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
           SELECT 1 FROM public.products p
           WHERE p.status = 'published'
             AND (p.main_image_path = _name OR _name = ANY(p.image_paths))
             AND left(_name, 37) = p.artisan_id::text || '/'
         )
      OR EXISTS (
           SELECT 1 FROM public.artisan_workshops w
           WHERE w.cover_image_path = _name
             AND w.hidden_at IS NULL
             AND left(_name, 37) = w.user_id::text || '/'
         )
      OR EXISTS (
           SELECT 1 FROM public.profiles pr
           JOIN public.user_roles r ON r.user_id = pr.id AND r.role = 'artisan'
           JOIN public.artisan_workshops w ON w.user_id = pr.id AND w.hidden_at IS NULL
           WHERE pr.avatar_url = _name
             AND left(_name, 37) = pr.id::text || '/'
         )
$$;