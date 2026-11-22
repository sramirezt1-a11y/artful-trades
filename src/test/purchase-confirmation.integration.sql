-- Synthetic rows only; every change rolls back. No webhook, email or stock update.
DO $test$
DECLARE product uuid; artisan uuid; buyer uuid; oid uuid; n integer;
BEGIN
 BEGIN
  SELECT id,artisan_id INTO product,artisan FROM public.products ORDER BY id LIMIT 1;
  SELECT buyer_id INTO buyer FROM public.orders LIMIT 1;
  IF product IS NULL OR buyer IS NULL THEN RAISE EXCEPTION 'Existing references required'; END IF;
  INSERT INTO public.orders(order_number,buyer_id,created_at) OVERRIDING SYSTEM VALUE
   VALUES(999999000,buyer,'2000-01-01') RETURNING id INTO oid;
  INSERT INTO public.order_items(order_id,product_id,artisan_id,product_name,unit_price,quantity)
   VALUES(oid,product,artisan,'Prueba transaccional',1,2);
  IF EXISTS(SELECT 1 FROM public.make_purchase_confirmations WHERE order_id=oid) THEN
   RAISE EXCEPTION 'An unpaid order must not create a confirmation'; END IF;
  UPDATE public.orders SET status='paid',payment_provider='integration-test',paid_at=now() WHERE id=oid;
  IF EXISTS(SELECT 1 FROM public.make_purchase_confirmations WHERE order_id=oid) THEN
   RAISE EXCEPTION 'A non-demo order must not create a confirmation'; END IF;
  UPDATE public.orders SET status='pending' WHERE id=oid;
  UPDATE public.orders SET status='paid',payment_provider='demo',paid_at=now() WHERE id=oid;
  SELECT count(*) INTO n FROM public.make_purchase_confirmations WHERE order_id=oid
   AND buyer_id=buyer AND order_number=999999000
   AND products='[{"nombre":"Prueba transaccional","cantidad":2}]'::jsonb;
  IF n<>1 THEN RAISE EXCEPTION 'Demo confirmation must preserve product quantities and owner'; END IF;
  UPDATE public.orders SET status='paid' WHERE id=oid;
  IF (SELECT count(*) FROM public.make_purchase_confirmations WHERE order_id=oid)<>1 THEN
   RAISE EXCEPTION 'Duplicate payment must not duplicate the confirmation'; END IF;
  SELECT count(*) INTO n FROM public.claim_make_purchase_confirmation(oid);
  IF n<>1 THEN RAISE EXCEPTION 'First reservation must claim one event'; END IF;
  SELECT count(*) INTO n FROM public.claim_make_purchase_confirmation(oid);
  IF n<>0 THEN RAISE EXCEPTION 'Repeated reservation must claim zero events'; END IF;
  IF has_table_privilege('authenticated','public.make_purchase_confirmations','SELECT')
   OR has_function_privilege('anon','public.claim_make_purchase_confirmation(uuid)','EXECUTE') THEN
   RAISE EXCEPTION 'Confirmation register must remain server-only'; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='Rollback verification';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN
  RAISE NOTICE 'Demo-only trigger, snapshots, deduplication and private access verified; all changes rolled back';
 END;
END $test$;