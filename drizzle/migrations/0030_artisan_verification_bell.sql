CREATE TABLE public.artisan_verification_notifications (
 artisan_id uuid PRIMARY KEY REFERENCES public.artisan_workshops(user_id) ON DELETE CASCADE,
 approved_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz
);
GRANT SELECT ON public.artisan_verification_notifications TO authenticated;
GRANT UPDATE(read_at) ON public.artisan_verification_notifications TO authenticated;
GRANT ALL ON public.artisan_verification_notifications TO service_role;
ALTER TABLE public.artisan_verification_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Artisan reads own verification" ON public.artisan_verification_notifications FOR SELECT TO authenticated USING(auth.uid()=artisan_id AND public.has_role(auth.uid(),'artisan'));
CREATE POLICY "Artisan reads own verification acknowledgement" ON public.artisan_verification_notifications FOR UPDATE TO authenticated USING(auth.uid()=artisan_id AND public.has_role(auth.uid(),'artisan')) WITH CHECK(auth.uid()=artisan_id AND public.has_role(auth.uid(),'artisan'));
CREATE OR REPLACE FUNCTION public.notify_workshop_verification() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.verification_status='verified' AND OLD.verification_status IS DISTINCT FROM 'verified' AND NEW.verification_reviewed_at IS NOT NULL AND NEW.verification_reviewed_by IS NOT NULL AND NEW.verification_reviewed_by<>NEW.user_id AND public.has_role(NEW.verification_reviewed_by,'admin') THEN
 INSERT INTO public.artisan_verification_notifications(artisan_id,approved_at,read_at) VALUES(NEW.user_id,NEW.verification_reviewed_at,NULL)
 ON CONFLICT(artisan_id) DO UPDATE SET approved_at=EXCLUDED.approved_at,read_at=NULL;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_workshop_verification() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER notify_verified_workshop AFTER UPDATE OF verification_status ON public.artisan_workshops FOR EACH ROW EXECUTE FUNCTION public.notify_workshop_verification();