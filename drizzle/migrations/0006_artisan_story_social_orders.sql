ALTER TABLE public.artisan_workshops
  ADD COLUMN story text CHECK (char_length(story) <= 3000),
  ADD COLUMN years_experience integer CHECK (years_experience BETWEEN 0 AND 100),
  ADD COLUMN team text CHECK (char_length(team) <= 500),
  ADD COLUMN work_meaning text CHECK (char_length(work_meaning) <= 1000),
  ADD COLUMN inspiration text CHECK (char_length(inspiration) <= 1000),
  ADD COLUMN instagram_url text CHECK (instagram_url ~ '^https://(www\.)?instagram\.com/'),
  ADD COLUMN tiktok_url text CHECK (tiktok_url ~ '^https://(www\.)?tiktok\.com/'),
  ADD COLUMN facebook_url text CHECK (facebook_url ~ '^https://(www\.|m\.)?(facebook|fb)\.com/'),
  ADD COLUMN video_url text CHECK (video_url ~ '^https://');

CREATE OR REPLACE VIEW public.public_artisans AS
 SELECT w.user_id AS artisan_id, w.workshop_name, w.bio, w.verification_status,
    w.department_code, w.province_code, w.district_code,
    d.name AS department_name, pr.name AS province_name, di.name AS district_name,
    p.full_name AS artisan_name,
    p.avatar_url AS avatar_path, w.story, w.years_experience, w.team, w.work_meaning, w.inspiration,
    w.instagram_url, w.tiktok_url, w.facebook_url, w.video_url
   FROM artisan_workshops w
     JOIN profiles p ON p.id = w.user_id
     LEFT JOIN ubigeo_departments d ON d.code = w.department_code
     LEFT JOIN ubigeo_provinces pr ON pr.code = w.province_code
     LEFT JOIN ubigeo_districts di ON di.code = w.district_code;

CREATE TYPE public.order_status AS ENUM ('pending','confirmed','preparing','shipped','completed','cancelled');

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  status public.order_status NOT NULL DEFAULT 'pending',
  delivery_department_code character(2),
  delivery_province_code character(4),
  delivery_district_code character(6),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  artisan_id uuid NOT NULL REFERENCES public.artisan_workshops(user_id),
  product_name text NOT NULL,
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_items_artisan_idx ON public.order_items(artisan_id);
CREATE INDEX order_items_order_idx ON public.order_items(order_id);
CREATE INDEX orders_buyer_idx ON public.orders(buyer_id);

GRANT SELECT ON public.orders, public.order_items TO authenticated;
GRANT ALL ON public.orders, public.order_items TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_order_artisan(_order_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = _order_id AND artisan_id = auth.uid())
$$;
CREATE OR REPLACE FUNCTION public.is_order_buyer(_order_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.orders WHERE id = _order_id AND buyer_id = auth.uid())
$$;

CREATE POLICY "Buyer or artisan read orders" ON public.orders FOR SELECT TO authenticated
  USING (buyer_id = auth.uid() OR public.is_order_artisan(id) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own items read" ON public.order_items FOR SELECT TO authenticated
  USING (artisan_id = auth.uid() OR public.is_order_buyer(order_id) OR public.has_role(auth.uid(),'admin'));

CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();