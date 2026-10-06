CREATE OR REPLACE FUNCTION public.artisan_update_order_status(_order_id uuid, _status text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _cur text; _steps text[] := ARRAY['paid','received','preparing','ready','shipped','in_transit','delivered']; _ci int; _ni int;
BEGIN
  IF NOT public.is_order_artisan(_order_id) THEN RAISE EXCEPTION 'Pedido no encontrado'; END IF;
  SELECT status::text INTO _cur FROM public.orders WHERE id = _order_id;
  _ci := array_position(_steps, _cur); _ni := array_position(_steps, _status);
  IF _ci IS NULL OR _ni IS NULL OR _ni <= _ci OR _ni = 1 THEN
    RAISE EXCEPTION 'Cambio de estado no permitido';
  END IF;
  EXECUTE 'UPDATE public.orders SET status = $1::public.order_status WHERE id = $2' USING _status, _order_id;
  EXECUTE 'INSERT INTO public.order_status_events (order_id, status) VALUES ($1, $2::public.order_status)' USING _order_id, _status;
END $function$;