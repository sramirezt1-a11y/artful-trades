ALTER TABLE public.notifications ADD COLUMN kind text NOT NULL DEFAULT 'new_product';
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN ('new_product', 'restock'));

ALTER TABLE public.notifications DROP CONSTRAINT notifications_user_id_product_id_key;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_user_product_kind_key UNIQUE (user_id, product_id, kind);

CREATE OR REPLACE FUNCTION public.notify_followers_on_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    INSERT INTO public.notifications (user_id, artisan_id, product_id, kind)
    SELECT f.buyer_id, NEW.artisan_id, NEW.id, 'new_product' FROM public.artisan_follows f
     WHERE f.artisan_id = NEW.artisan_id AND f.notify
    ON CONFLICT (user_id, product_id, kind) DO NOTHING;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.notify_followers_on_restock()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Solo reposiciones de un producto que ya estaba publicado y agotado.
  IF OLD.status = 'published' AND NEW.status = 'published' AND OLD.stock = 0 AND NEW.stock > 0 THEN
    INSERT INTO public.notifications (user_id, artisan_id, product_id, kind)
    SELECT f.buyer_id, NEW.artisan_id, NEW.id, 'restock' FROM public.artisan_follows f
     WHERE f.artisan_id = NEW.artisan_id AND f.notify
    ON CONFLICT (user_id, product_id, kind)
    DO UPDATE SET created_at = now(), read_at = NULL;
  END IF;
  RETURN NEW;
END $function$;

REVOKE ALL ON FUNCTION public.notify_followers_on_restock() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_notify_followers_restock
AFTER UPDATE OF stock ON public.products
FOR EACH ROW WHEN (OLD.stock = 0 AND NEW.stock > 0)
EXECUTE FUNCTION public.notify_followers_on_restock();