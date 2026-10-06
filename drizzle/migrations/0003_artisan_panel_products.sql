ALTER TABLE public.artisan_workshops
  ADD COLUMN department_code CHAR(2),
  ADD COLUMN province_code CHAR(4),
  ADD COLUMN district_code CHAR(6),
  ADD COLUMN address_line TEXT CHECK (address_line IS NULL OR char_length(address_line) <= 200),
  ADD COLUMN address_number TEXT CHECK (address_number IS NULL OR char_length(address_number) <= 50),
  ADD COLUMN postal_code TEXT CHECK (postal_code IS NULL OR postal_code ~ '^\d{5}$'),
  ADD COLUMN reference TEXT CHECK (reference IS NULL OR char_length(reference) <= 250),
  ADD CONSTRAINT workshop_province_fk FOREIGN KEY (province_code, department_code) REFERENCES public.ubigeo_provinces(code, department_code),
  ADD CONSTRAINT workshop_district_fk FOREIGN KEY (district_code, province_code) REFERENCES public.ubigeo_districts(code, province_code),
  ADD CONSTRAINT workshop_location_complete CHECK (
    (department_code IS NULL AND province_code IS NULL AND district_code IS NULL)
    OR (department_code IS NOT NULL AND province_code IS NOT NULL AND district_code IS NOT NULL)
  );

CREATE TABLE public.categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0
);
CREATE TABLE public.subcategories (
  id SERIAL PRIMARY KEY,
  category_id INT NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE (category_id, name),
  UNIQUE (id, category_id)
);
GRANT SELECT ON public.categories, public.subcategories TO anon, authenticated;
GRANT ALL ON public.categories, public.subcategories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read categories" ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read subcategories" ON public.subcategories FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.categories (slug, name, sort_order) VALUES
 ('textiles','Textiles',1),('ceramica','Cerámica',2),('joyeria','Joyería',3),('bolsos-accesorios','Bolsos y accesorios',4),
 ('fibras-cesteria','Fibras y cestería',5),('decoracion-hogar','Decoración y hogar',6),('arte-tradicional','Arte tradicional',7);

INSERT INTO public.subcategories (category_id, name, sort_order)
SELECT c.id, s.name, s.ord FROM public.categories c
JOIN (VALUES
 ('textiles','Mantas',1),('textiles','Ponchos',2),('textiles','Chullos y gorros',3),('textiles','Bufandas',4),('textiles','Tejidos',5),('textiles','Ropa artesanal',6),('textiles','Otros textiles',7),
 ('ceramica','Vasijas',1),('ceramica','Tazas y vasos',2),('ceramica','Platos y fuentes',3),('ceramica','Esculturas',4),('ceramica','Objetos decorativos',5),('ceramica','Otros',6),
 ('joyeria','Aretes',1),('joyeria','Collares',2),('joyeria','Pulseras',3),('joyeria','Anillos',4),('joyeria','Broches',5),('joyeria','Sets de joyería',6),
 ('bolsos-accesorios','Carteras',1),('bolsos-accesorios','Billeteras',2),('bolsos-accesorios','Monederos',3),('bolsos-accesorios','Bolsos',4),('bolsos-accesorios','Mochilas',5),('bolsos-accesorios','Cinturones',6),('bolsos-accesorios','Llaveros',7),('bolsos-accesorios','Otros accesorios',8),
 ('fibras-cesteria','Canastas',1),('fibras-cesteria','Sombreros',2),('fibras-cesteria','Bolsos de fibra',3),('fibras-cesteria','Cestería decorativa',4),('fibras-cesteria','Objetos tejidos con fibras naturales',5),
 ('decoracion-hogar','Cuadros',1),('decoracion-hogar','Adornos',2),('decoracion-hogar','Textiles para el hogar',3),('decoracion-hogar','Centros de mesa',4),('decoracion-hogar','Objetos decorativos',5),('decoracion-hogar','Otros',6),
 ('arte-tradicional','Máscaras',1),('arte-tradicional','Esculturas',2),('arte-tradicional','Figuras tradicionales',3),('arte-tradicional','Retablos',4),('arte-tradicional','Arte popular',5),('arte-tradicional','Piezas ceremoniales/decorativas',6)
) AS s(slug,name,ord) ON s.slug = c.slug;

CREATE TYPE public.product_status AS ENUM ('draft','published');

CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id UUID NOT NULL REFERENCES public.artisan_workshops(user_id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 3 AND 120),
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 10 AND 2000),
  category_id INT NOT NULL REFERENCES public.categories(id),
  subcategory_id INT NOT NULL,
  price NUMERIC(10,2) NOT NULL CHECK (price > 0 AND price <= 100000),
  stock INT NOT NULL CHECK (stock >= 0 AND stock <= 100000),
  material TEXT NOT NULL CHECK (char_length(trim(material)) BETWEEN 2 AND 60),
  technique TEXT CHECK (technique IS NULL OR char_length(technique) <= 80),
  main_image_path TEXT NOT NULL,
  image_paths TEXT[] NOT NULL DEFAULT '{}',
  dimensions TEXT CHECK (dimensions IS NULL OR char_length(dimensions) <= 100),
  weight_kg NUMERIC(7,3) CHECK (weight_kg IS NULL OR weight_kg > 0),
  status public.product_status NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (subcategory_id, category_id) REFERENCES public.subcategories(id, category_id)
);
CREATE INDEX ON public.products(artisan_id);
CREATE INDEX ON public.products(status);
CREATE INDEX ON public.products(category_id, subcategory_id);

GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read published products" ON public.products FOR SELECT TO anon, authenticated USING (status = 'published');
CREATE POLICY "Artisan read own products" ON public.products FOR SELECT TO authenticated USING (auth.uid() = artisan_id);
CREATE POLICY "Artisan insert own products" ON public.products FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = artisan_id AND public.has_role(auth.uid(),'artisan'));
CREATE POLICY "Artisan update own products" ON public.products FOR UPDATE TO authenticated
  USING (auth.uid() = artisan_id) WITH CHECK (auth.uid() = artisan_id AND public.has_role(auth.uid(),'artisan'));
CREATE POLICY "Artisan delete own products" ON public.products FOR DELETE TO authenticated USING (auth.uid() = artisan_id);

CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Public artisan card: safe columns only (no street address, phone or email)
CREATE VIEW public.public_artisans AS
SELECT w.user_id AS artisan_id, w.workshop_name, w.bio, w.verification_status,
       w.department_code, w.province_code, w.district_code,
       d.name AS department_name, pr.name AS province_name, di.name AS district_name,
       p.full_name AS artisan_name
FROM public.artisan_workshops w
JOIN public.profiles p ON p.id = w.user_id
LEFT JOIN public.ubigeo_departments d ON d.code = w.department_code
LEFT JOIN public.ubigeo_provinces pr ON pr.code = w.province_code
LEFT JOIN public.ubigeo_districts di ON di.code = w.district_code;
GRANT SELECT ON public.public_artisans TO anon, authenticated;

CREATE POLICY "Anyone can view product images" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'product-images');
CREATE POLICY "Artisans upload own product images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND (storage.foldername(name))[1] = auth.uid()::text AND public.has_role(auth.uid(),'artisan'));
CREATE POLICY "Artisans update own product images" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Artisans delete own product images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = auth.uid()::text);