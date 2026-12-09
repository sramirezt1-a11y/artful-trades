CREATE OR REPLACE FUNCTION public.guard_product_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'published'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published' OR NEW.artisan_id IS DISTINCT FROM OLD.artisan_id)
     AND NOT EXISTS (
       SELECT 1 FROM public.artisan_workshops w
       WHERE w.user_id = NEW.artisan_id AND w.verification_status = 'verified'
     ) THEN
    RAISE EXCEPTION 'Solo los talleres verificados pueden publicar productos' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.guard_product_publication() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_guard_product_publication
BEFORE INSERT OR UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.guard_product_publication();