-- Transactional verification only: all fixture writes roll back, no webhook is called.
DO $test$
DECLARE product uuid; buyer uuid; artisan uuid; name text; oid uuid; ids uuid[] := '{}'; n integer;
BEGIN
 BEGIN
  SELECT p.id,p.artisan_id,p.name INTO product,artisan,name FROM public.products p ORDER BY p.id LIMIT 1;
  SELECT buyer_id INTO buyer FROM public.orders LIMIT 1;
  IF product IS NULL OR buyer IS NULL THEN RAISE EXCEPTION 'Existing product and buyer required'; END IF;
  UPDATE public.products SET stock=6 WHERE id=product;
  UPDATE public.products SET stock=5 WHERE id=product;
  FOR step IN 1..4 LOOP
   IF step=3 THEN UPDATE public.products SET stock=3 WHERE id=product; END IF;
   IF step=4 THEN UPDATE public.products SET stock=4 WHERE id=product; END IF;
   SET CONSTRAINTS queue_paid_stock_alerts DEFERRED;
   INSERT INTO public.orders(order_number,buyer_id,created_at) OVERRIDING SYSTEM VALUE
    VALUES(-9999100-step,buyer,'2000-01-01') RETURNING id INTO oid;
   ids := array_append(ids,oid);
   INSERT INTO public.order_items(order_id,product_id,artisan_id,product_name,unit_price,quantity)
    VALUES(oid,product,artisan,name,1,CASE WHEN step<=2 THEN 2 ELSE 1 END);
   PERFORM public.mark_order_paid(oid,'stock-verification',oid::text);
   SET CONSTRAINTS queue_paid_stock_alerts IMMEDIATE;
   SELECT count(*) INTO n FROM public.stock_alert_deliveries WHERE order_id=oid;
   IF n <> (CASE WHEN step IN (1,4) THEN 1 ELSE 0 END) THEN
    RAISE EXCEPTION 'Wrong alert count at step %: %',step,n;
   END IF;
   IF step=1 THEN
    IF NOT EXISTS(SELECT 1 FROM public.stock_alert_deliveries WHERE order_id=oid AND stock=3) THEN
     RAISE EXCEPTION 'Must capture stock 3 after payment'; END IF;
    PERFORM public.mark_order_paid(oid,'stock-verification',oid::text);
    IF (SELECT stock FROM public.products WHERE id=product) <> 3 THEN RAISE EXCEPTION 'Repeated payment deducted stock'; END IF;
    SELECT count(*) INTO n FROM public.claim_stock_alerts(oid);
    IF n <> 1 THEN RAISE EXCEPTION 'First claim must return one'; END IF;
    SELECT count(*) INTO n FROM public.claim_stock_alerts(oid);
    IF n <> 0 THEN RAISE EXCEPTION 'Duplicate claim must return zero'; END IF;
   END IF;
  END LOOP;
  IF has_table_privilege('anon','public.stock_alert_deliveries','SELECT')
   OR has_table_privilege('authenticated','public.stock_alert_cycles','UPDATE')
   OR has_function_privilege('authenticated','public.claim_stock_alerts(uuid)','EXECUTE') THEN
   RAISE EXCEPTION 'Stock alerts must be service-only'; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='rollback successful verification';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN
  RAISE NOTICE 'Stock alert threshold, replenishment, deduplication and access verified; changes rolled back';
 END;
END $test$;