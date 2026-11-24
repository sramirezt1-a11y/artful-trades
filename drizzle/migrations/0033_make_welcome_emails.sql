CREATE TABLE public.welcome_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.welcome_deliveries TO service_role;
REVOKE ALL ON public.welcome_deliveries FROM anon, authenticated;
ALTER TABLE public.welcome_deliveries ENABLE ROW LEVEL SECURITY;
CREATE INDEX welcome_deliveries_due_idx ON public.welcome_deliveries (next_attempt_at) WHERE status IN ('pending','sending');

-- Only profiles inserted from now on (new signups) get a welcome; existing users are never backfilled.
CREATE OR REPLACE FUNCTION public.enqueue_welcome_delivery()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.welcome_deliveries (user_id, full_name, email)
  VALUES (NEW.id, NEW.full_name, NEW.email)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW; -- never block signup
END $$;
REVOKE ALL ON FUNCTION public.enqueue_welcome_delivery() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER profiles_enqueue_welcome AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enqueue_welcome_delivery();

-- Atomic claim: due pending rows, plus reservations stuck in sending for 15+ minutes.
CREATE OR REPLACE FUNCTION public.claim_welcome_deliveries(_limit integer DEFAULT 20)
RETURNS SETOF public.welcome_deliveries LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  UPDATE public.welcome_deliveries d SET status = 'sending', claimed_at = now(), attempts = d.attempts + 1
  WHERE d.id IN (
    SELECT w.id FROM public.welcome_deliveries w
    WHERE (w.status = 'pending' AND w.next_attempt_at <= now())
       OR (w.status = 'sending' AND w.claimed_at < now() - interval '15 minutes')
    ORDER BY w.created_at LIMIT least(greatest(_limit,1),50)
    FOR UPDATE SKIP LOCKED)
  RETURNING d.*;
END $$;
REVOKE ALL ON FUNCTION public.claim_welcome_deliveries(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_welcome_deliveries(integer) TO service_role;