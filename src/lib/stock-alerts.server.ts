import { stockAlertPayload, stockWebhookTarget } from "./stock-alerts";

export async function authenticateStockRequest(request: Request): Promise<Response | null> {
  const key = process.env["MAKE_STOCK_API_KEY"];
  if (!key) return Response.json({ error: "Conexión no configurada" }, { status: 503 });
  const supplied = request.headers.get("x-make-apikey") ?? "";
  const { createHash, timingSafeEqual } = await import("node:crypto");
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return supplied && timingSafeEqual(digest(supplied), digest(key))
    ? null : Response.json({ error: "No autorizado" }, { status: 401 });
}

// Called only after verified payment, or by the stock-secret-protected recovery endpoint.
export async function dispatchStockAlerts(orderId?: string) {
  const key = process.env["MAKE_STOCK_API_KEY"];
  const target = stockWebhookTarget(process.env["MAKE_STOCK_WEBHOOK_URL"] ?? "");
  if (!key || !target) return { configured: false, sent: 0, failed: 0 };
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: events, error } = await db.rpc("claim_stock_alerts", orderId ? { _order_id: orderId } : {});
  if (error) throw new Error("No se pudieron reservar las alertas de inventario");
  let sent = 0;
  let failed = 0;
  const rows = events ?? [];
  // Four concurrent sends stay under the runtime's six-connection limit.
  for (let start = 0; start < rows.length; start += 4) {
    await Promise.all(rows.slice(start, start + 4).map(async (event) => {
      let status: "sent" | "failed" | "unknown" = "failed";
      let attempted = false;
      try {
        const { data: artisan, error: contactError } = await db.from("profiles")
          .select("full_name,email").eq("id", event.artisan_id).maybeSingle();
        if (contactError || !artisan) throw new Error("Contacto no disponible");
        const payload = stockAlertPayload.parse({ tipo: "stock_bajo", evento_id: event.id,
          producto_id: event.product_id, producto_nombre: event.product_name, stock: event.stock,
          artesano_id: event.artisan_id, artesano_nombre: artisan.full_name,
          artesano_correo: artisan.email, fecha: event.created_at });
        attempted = true;
        const response = await fetch(target, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(3000),
          headers: { "content-type": "application/json", "x-make-apikey": key, "x-idempotency-key": event.id },
          body: JSON.stringify(payload) });
        status = response.ok ? "sent" : "unknown";
      } catch { status = attempted ? "unknown" : "failed"; }
      // Never auto-release a reservation: a lost response must not duplicate an alert.
      const { error: saveError } = await db.from("stock_alert_deliveries").update({ status,
        sent_at: status === "sent" ? new Date().toISOString() : null,
        last_error: status === "sent" ? null : status === "unknown" ? "Make no confirmó la recepción; requiere revisión" : "No se pudo preparar el aviso",
      }).eq("id", event.id).eq("status", "sending");
      if (saveError) throw new Error("No se pudo registrar el resultado de inventario");
      if (status === "sent") sent++; else failed++;
    }));
  }
  return { configured: true, sent, failed };
}

export async function notifyLowStockAfterPayment(orderId: string): Promise<void> {
  try {
    let result;
    do { result = await dispatchStockAlerts(orderId); }
    while (result.sent + result.failed === 20);
  }
  catch { console.error("[stock-alerts] Aviso pendiente de revisión; la compra sigue confirmada"); }
}