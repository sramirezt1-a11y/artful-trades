ALTER TABLE public.products
  ADD COLUMN origin_uses_workshop boolean NOT NULL DEFAULT true,
  ADD COLUMN origin_department_code character(2),
  ADD COLUMN origin_province_code character(4),
  ADD COLUMN origin_district_code character(6);

-- backfill existing products from workshop location
UPDATE public.products p SET origin_department_code = w.department_code, origin_province_code = w.province_code, origin_district_code = w.district_code
FROM public.artisan_workshops w WHERE w.user_id = p.artisan_id;

ALTER TABLE public.products
  ADD CONSTRAINT products_origin_district_fk FOREIGN KEY (origin_district_code, origin_province_code) REFERENCES public.ubigeo_districts(code, province_code),
  ADD CONSTRAINT products_origin_province_fk FOREIGN KEY (origin_province_code, origin_department_code) REFERENCES public.ubigeo_provinces(code, department_code),
  ADD CONSTRAINT products_origin_custom_complete CHECK (origin_uses_workshop OR (origin_department_code IS NOT NULL AND origin_province_code IS NOT NULL AND origin_district_code IS NOT NULL));

CREATE INDEX products_origin_idx ON public.products (origin_department_code, origin_province_code, origin_district_code);

CREATE OR REPLACE FUNCTION public.product_sync_origin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.origin_uses_workshop THEN
    SELECT department_code, province_code, district_code
      INTO NEW.origin_department_code, NEW.origin_province_code, NEW.origin_district_code
      FROM public.artisan_workshops WHERE user_id = NEW.artisan_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_product_sync_origin BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.product_sync_origin();

CREATE OR REPLACE FUNCTION public.workshop_propagate_origin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF (NEW.department_code, NEW.province_code, NEW.district_code) IS DISTINCT FROM (OLD.department_code, OLD.province_code, OLD.district_code) THEN
    UPDATE public.products SET origin_department_code = NEW.department_code, origin_province_code = NEW.province_code, origin_district_code = NEW.district_code
    WHERE artisan_id = NEW.user_id AND origin_uses_workshop;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_workshop_propagate_origin AFTER UPDATE ON public.artisan_workshops
  FOR EACH ROW EXECUTE FUNCTION public.workshop_propagate_origin();