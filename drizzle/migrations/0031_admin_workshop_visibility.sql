ALTER TABLE public.artisan_workshops ADD COLUMN hidden_at timestamptz, ADD COLUMN hidden_by uuid;
CREATE OR REPLACE FUNCTION public.guard_workshop_visibility() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.hidden_at:=NULL; NEW.hidden_by:=NULL;
 ELSIF NEW.hidden_at IS DISTINCT FROM OLD.hidden_at OR NEW.hidden_by IS DISTINCT FROM OLD.hidden_by THEN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Solo administradores pueden retirar o restaurar talleres' USING ERRCODE='42501'; END IF;
  NEW.hidden_by:=CASE WHEN NEW.hidden_at IS NULL THEN NULL ELSE auth.uid() END;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER trg_guard_workshop_visibility BEFORE INSERT OR UPDATE ON public.artisan_workshops FOR EACH ROW EXECUTE FUNCTION public.guard_workshop_visibility();
CREATE OR REPLACE FUNCTION public.set_workshop_visibility(_artisan_id uuid,_hidden boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'No autorizado' USING ERRCODE='42501'; END IF;
 UPDATE public.artisan_workshops SET hidden_at=CASE WHEN _hidden THEN coalesce(hidden_at,now()) ELSE NULL END,hidden_by=CASE WHEN _hidden THEN auth.uid() ELSE NULL END WHERE user_id=_artisan_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Taller no encontrado'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_workshop_visibility(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_workshop_visibility(uuid,boolean) TO authenticated;
CREATE OR REPLACE VIEW public.public_artisans AS SELECT w.user_id AS artisan_id,w.workshop_name,w.bio,w.verification_status,w.department_code,w.province_code,w.district_code,d.name AS department_name,pr.name AS province_name,di.name AS district_name,p.full_name AS artisan_name,p.avatar_url AS avatar_path,w.story,w.years_experience,w.team,w.work_meaning,w.inspiration,w.instagram_url,w.tiktok_url,w.facebook_url,w.video_url,w.cover_image_path,w.pickup_enabled,w.pickup_days,w.pickup_open,w.pickup_close,w.pickup_preparation_hours FROM public.artisan_workshops w JOIN public.profiles p ON p.id=w.user_id LEFT JOIN public.ubigeo_departments d ON d.code=w.department_code LEFT JOIN public.ubigeo_provinces pr ON pr.code=w.province_code LEFT JOIN public.ubigeo_districts di ON di.code=w.district_code WHERE w.hidden_at IS NULL;
GRANT SELECT ON public.public_artisans TO anon,authenticated;