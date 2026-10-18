ALTER TABLE public.artisan_workshops ADD COLUMN cover_image_path text;
CREATE OR REPLACE VIEW public.public_artisans AS
 SELECT w.user_id AS artisan_id, w.workshop_name, w.bio, w.verification_status,
    w.department_code, w.province_code, w.district_code,
    d.name AS department_name, pr.name AS province_name, di.name AS district_name,
    p.full_name AS artisan_name, p.avatar_url AS avatar_path,
    w.story, w.years_experience, w.team, w.work_meaning, w.inspiration,
    w.instagram_url, w.tiktok_url, w.facebook_url, w.video_url, w.cover_image_path
 FROM public.artisan_workshops w
 JOIN public.profiles p ON p.id = w.user_id
 LEFT JOIN public.ubigeo_departments d ON d.code = w.department_code
 LEFT JOIN public.ubigeo_provinces pr ON pr.code = w.province_code
 LEFT JOIN public.ubigeo_districts di ON di.code = w.district_code;