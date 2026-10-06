REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, phone, avatar_url) ON public.profiles TO authenticated;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_phone_format CHECK (phone ~ '^\+51\d{9}$');
ALTER TABLE public.profiles ADD CONSTRAINT profiles_full_name_len CHECK (char_length(trim(full_name)) BETWEEN 2 AND 100);