ALTER TABLE public.reviews ADD COLUMN buyer_display text;
CREATE OR REPLACE FUNCTION public.review_set_buyer_display()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _n text;
BEGIN
  SELECT trim(full_name) INTO _n FROM public.profiles WHERE id = NEW.buyer_id;
  NEW.buyer_display := CASE WHEN coalesce(_n,'') = '' THEN 'Comprador AYNI'
    ELSE split_part(_n,' ',1) || CASE WHEN split_part(_n,' ',2) <> '' THEN ' ' || left(split_part(_n,' ',2),1) || '.' ELSE '' END END;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_review_buyer_display BEFORE INSERT ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.review_set_buyer_display();
GRANT SELECT (buyer_display) ON public.reviews TO anon, authenticated;