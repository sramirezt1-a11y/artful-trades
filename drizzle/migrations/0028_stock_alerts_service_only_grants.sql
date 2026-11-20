REVOKE ALL ON TABLE public.stock_alert_cycles, public.stock_alert_deliveries FROM anon, authenticated;
GRANT ALL ON TABLE public.stock_alert_cycles, public.stock_alert_deliveries TO service_role;