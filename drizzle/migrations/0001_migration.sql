-- UBIGEO (INEI) tables
CREATE TABLE public.ubigeo_departments (
  code CHAR(2) PRIMARY KEY,
  name TEXT NOT NULL
);
CREATE TABLE public.ubigeo_provinces (
  code CHAR(4) PRIMARY KEY,
  department_code CHAR(2) NOT NULL REFERENCES public.ubigeo_departments(code),
  name TEXT NOT NULL,
  UNIQUE (code, department_code)
);
CREATE TABLE public.ubigeo_districts (
  code CHAR(6) PRIMARY KEY,
  province_code CHAR(4) NOT NULL REFERENCES public.ubigeo_provinces(code),
  name TEXT NOT NULL,
  UNIQUE (code, province_code)
);
CREATE INDEX ON public.ubigeo_provinces(department_code);
CREATE INDEX ON public.ubigeo_districts(province_code);

GRANT SELECT ON public.ubigeo_departments, public.ubigeo_provinces, public.ubigeo_districts TO anon, authenticated;
GRANT ALL ON public.ubigeo_departments, public.ubigeo_provinces, public.ubigeo_districts TO service_role;
ALTER TABLE public.ubigeo_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ubigeo_provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ubigeo_districts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read departments" ON public.ubigeo_departments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read provinces" ON public.ubigeo_provinces FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read districts" ON public.ubigeo_districts FOR SELECT TO anon, authenticated USING (true);

-- Load official INEI ubigeo list
CREATE EXTENSION IF NOT EXISTS http WITH SCHEMA extensions;

CREATE TEMP TABLE _ub ON COMMIT DROP AS
SELECT split_part(l,',',1) AS code, split_part(l,',',3) AS dep, split_part(l,',',4) AS prov, split_part(l,',',5) AS dist
FROM (
  SELECT string_to_table((extensions.http_get('https://raw.githubusercontent.com/jmcastagnetto/ubigeo-peru-aumentado/main/ubigeo_distrito.csv')).content, E'\n') AS l
) s
WHERE split_part(l,',',1) ~ '^\d{6}$';

INSERT INTO public.ubigeo_departments(code, name)
SELECT DISTINCT left(code,2), initcap(dep) FROM _ub;
INSERT INTO public.ubigeo_provinces(code, department_code, name)
SELECT DISTINCT left(code,4), left(code,2), initcap(prov) FROM _ub;
INSERT INTO public.ubigeo_districts(code, province_code, name)
SELECT code, left(code,4), initcap(dist) FROM _ub;

-- Buyer addresses
CREATE TABLE public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT CHECK (label IS NULL OR char_length(label) <= 50),
  department_code CHAR(2) NOT NULL,
  province_code CHAR(4) NOT NULL,
  district_code CHAR(6) NOT NULL,
  address_line TEXT NOT NULL CHECK (char_length(trim(address_line)) BETWEEN 3 AND 200),
  address_number TEXT CHECK (address_number IS NULL OR char_length(address_number) <= 50),
  postal_code TEXT CHECK (postal_code IS NULL OR postal_code ~ '^\d{5}$'),
  reference TEXT CHECK (reference IS NULL OR char_length(reference) <= 250),
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (province_code, department_code) REFERENCES public.ubigeo_provinces(code, department_code),
  FOREIGN KEY (district_code, province_code) REFERENCES public.ubigeo_districts(code, province_code)
);
CREATE INDEX ON public.addresses(user_id);
CREATE UNIQUE INDEX addresses_one_default_per_user ON public.addresses(user_id) WHERE is_default;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.addresses TO authenticated;
GRANT ALL ON public.addresses TO service_role;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own addresses read" ON public.addresses FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own addresses insert" ON public.addresses FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own addresses update" ON public.addresses FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own addresses delete" ON public.addresses FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER trg_addresses_updated BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- First address becomes default automatically
CREATE OR REPLACE FUNCTION public.address_first_default()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.addresses WHERE user_id = NEW.user_id AND is_default) THEN
    NEW.is_default := true;
  ELSIF NEW.is_default THEN
    UPDATE public.addresses SET is_default = false WHERE user_id = NEW.user_id AND is_default;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_address_first_default BEFORE INSERT ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.address_first_default();

-- When the default is deleted, promote the most recent remaining address
CREATE OR REPLACE FUNCTION public.address_promote_on_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.is_default THEN
    UPDATE public.addresses SET is_default = true
    WHERE id = (SELECT id FROM public.addresses WHERE user_id = OLD.user_id ORDER BY created_at DESC LIMIT 1);
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER trg_address_promote AFTER DELETE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.address_promote_on_delete();
REVOKE EXECUTE ON FUNCTION public.address_promote_on_delete() FROM PUBLIC, anon, authenticated;

-- Atomically set a default address for the caller
CREATE OR REPLACE FUNCTION public.set_default_address(_address_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.addresses WHERE id = _address_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Dirección no encontrada';
  END IF;
  UPDATE public.addresses SET is_default = false WHERE user_id = auth.uid() AND is_default AND id <> _address_id;
  UPDATE public.addresses SET is_default = true WHERE id = _address_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_default_address(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_default_address(UUID) TO authenticated;