CREATE TABLE public.make_order_deliveries (
  event_key text PRIMARY KEY,
  order_id uuid UNIQUE REFERENCES public.orders(id) ON DELETE SET NULL,
  is_test boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  locked_until timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.make_order_deliveries TO service_role;
ALTER TABLE public.make_order_deliveries ENABLE ROW LEVEL SECURITY;

-- Atomically claim one delivery for sending; prevents two concurrent sends of the same event.
CREATE OR REPLACE FUNCTION public.claim_make_delivery(_event_key text, _max_attempts integer DEFAULT 5)
RETURNS SETOF public.make_order_deliveries
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.make_order_deliveries
     SET status = 'sending', attempts = attempts + 1,
         locked_until = now() + interval '2 minutes', updated_at = now()
   WHERE event_key = _event_key
     AND status IN ('pending','failed','sending')
     AND attempts < _max_attempts
     AND (locked_until IS NULL OR locked_until < now())
  RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.claim_make_delivery(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_make_delivery(text, integer) TO service_role;