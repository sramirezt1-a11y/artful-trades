ALTER TABLE public.artisan_workshops ADD COLUMN verification_review_note text, ADD COLUMN verification_reviewed_at timestamptz, ADD COLUMN verification_reviewed_by uuid;
CREATE OR REPLACE FUNCTION public.workshop_registration_complete(_name text, _bio text, _department text, _province text, _district text, _address text, _full_name text, _phone text, _email text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT coalesce(length(trim(_name)) >= 2 AND length(trim(_bio)) >= 20 AND _department ~ '^\d{2}$' AND _province ~ '^\d{4}$' AND _district ~ '^\d{6}$' AND length(trim(_address)) >= 3 AND length(trim(_full_name)) >= 2 AND _phone ~ '^\+51\d{9}$' AND length(trim(_email)) > 3, false)
$$;
REVOKE ALL ON FUNCTION public.workshop_registration_complete(text,text,text,text,text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.workshop_registration_complete(text,text,text,text,text,text,text,text,text) TO authenticated, service_role;
UPDATE public.artisan_workshops w SET verification_status = CASE WHEN w.verification_status='verified' THEN 'verified' WHEN public.workshop_registration_complete(w.workshop_name,w.bio,w.department_code,w.province_code,w.district_code,w.address_line,p.full_name,p.phone,p.email) AND w.verification_status <> 'rejected' THEN 'pending' ELSE 'incomplete' END FROM public.profiles p WHERE p.id=w.user_id;
ALTER TABLE public.artisan_workshops ALTER COLUMN verification_status SET DEFAULT 'incomplete';
CREATE OR REPLACE FUNCTION public.guard_verification_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _complete boolean; _core_changed boolean := false; _admin boolean := coalesce(public.has_role(auth.uid(),'admin'),false);
BEGIN
 IF TG_OP='UPDATE' THEN
   IF (NEW.verification_status IS DISTINCT FROM OLD.verification_status OR NEW.verification_review_note IS DISTINCT FROM OLD.verification_review_note OR NEW.verification_reviewed_at IS DISTINCT FROM OLD.verification_reviewed_at OR NEW.verification_reviewed_by IS DISTINCT FROM OLD.verification_reviewed_by) AND auth.uid() IS NOT NULL THEN
     IF NOT _admin OR auth.uid()=NEW.user_id THEN RAISE EXCEPTION 'Solo un administrador puede revisar un taller ajeno' USING ERRCODE='42501'; END IF;
   END IF;
   _core_changed := ROW(NEW.workshop_name,NEW.bio,NEW.department_code,NEW.province_code,NEW.district_code,NEW.address_line) IS DISTINCT FROM ROW(OLD.workshop_name,OLD.bio,OLD.department_code,OLD.province_code,OLD.district_code,OLD.address_line);
 ELSE
   NEW.verification_status := 'incomplete'; NEW.verification_review_note := NULL; NEW.verification_reviewed_at := NULL; NEW.verification_reviewed_by := NULL;
 END IF;
 SELECT public.workshop_registration_complete(NEW.workshop_name,NEW.bio,NEW.department_code,NEW.province_code,NEW.district_code,NEW.address_line,p.full_name,p.phone,p.email) INTO _complete FROM public.profiles p WHERE p.id=NEW.user_id;
 IF _core_changed THEN NEW.verification_review_note := NULL; NEW.verification_reviewed_at := NULL; NEW.verification_reviewed_by := NULL; END IF;
 IF NEW.verification_status='verified' AND NOT _core_changed THEN
   IF NOT coalesce(_complete,false) THEN NEW.verification_status := 'incomplete'; END IF;
 ELSE
   NEW.verification_status := CASE WHEN coalesce(_complete,false) AND NEW.verification_review_note IS NULL THEN 'pending' ELSE 'incomplete' END;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER trg_guard_verification ON public.artisan_workshops;
CREATE TRIGGER trg_guard_verification BEFORE INSERT OR UPDATE ON public.artisan_workshops FOR EACH ROW EXECUTE FUNCTION public.guard_verification_status();
CREATE OR REPLACE FUNCTION public.review_artisan_workshop(_artisan_id uuid, _approve boolean, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _w public.artisan_workshops; _p public.profiles;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') OR auth.uid()=_artisan_id THEN RAISE EXCEPTION 'No autorizado' USING ERRCODE='42501'; END IF;
 SELECT * INTO _w FROM public.artisan_workshops WHERE user_id=_artisan_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Taller no encontrado'; END IF;
 SELECT * INTO _p FROM public.profiles WHERE id=_artisan_id;
 IF _approve AND NOT public.workshop_registration_complete(_w.workshop_name,_w.bio,_w.department_code,_w.province_code,_w.district_code,_w.address_line,_p.full_name,_p.phone,_p.email) THEN RAISE EXCEPTION 'El registro está incompleto'; END IF;
 IF NOT _approve AND coalesce(length(trim(_note)),0)=0 THEN RAISE EXCEPTION 'Indica el motivo del rechazo'; END IF;
 IF length(_note)>1000 THEN RAISE EXCEPTION 'Motivo demasiado largo'; END IF;
 UPDATE public.artisan_workshops SET verification_status=CASE WHEN _approve THEN 'verified' ELSE 'incomplete' END, verification_review_note=CASE WHEN _approve THEN NULL ELSE trim(_note) END, verification_reviewed_at=now(), verification_reviewed_by=auth.uid() WHERE user_id=_artisan_id;
END $$;
REVOKE ALL ON FUNCTION public.review_artisan_workshop(uuid,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_artisan_workshop(uuid,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_artisan_workshop(uuid,boolean,text) TO service_role;