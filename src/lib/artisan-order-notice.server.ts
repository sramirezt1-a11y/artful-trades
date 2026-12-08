import { buildArtisanOrderNotice } from "./artisan-order-notice";
import { purchaseWebhookTarget } from "./purchase-confirmation";

// Internal-only: called by the server right after a payment is confirmed.
// One notice per order and artisan; a claimed notice is never sent twice.
export async function dispatchArtisanOrderNotices(orderId: string) {
  const key = process.env["MAKE_API_KEY_NEW"];
  const target = purchaseWebhookTarget(process.env["MAKE_ARTISAN_ORDER_WEBHOOK_URL"] ?? "");
  if (!key || !target) return { status: "unconfigured" as const };
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: rows, error } = await db.rpc("claim_make_artisan_order_notices", { _order_id: orderId });
  if (error) throw new Error("No se pudieron reservar los avisos");
  const results = await Promise.all((rows ?? []).map(async (row) => {
    let status: "sent" | "failed" | "unknown" = "failed";
    let attempted = false;
    try {
      // The artisan's contact comes from their own account, never from the browser.
      const { data: artisan, error: contactError } = await db.auth.admin.getUserById(row.artisan_id);
      if (contactError || !artisan.user?.email) throw new Error("Correo no disponible");
      const payload = buildArtisanOrderNotice(row, artisan.user.email);
      attempted = true;
      const response = await fetch(target, {
        method: "POST", redirect: "manual", signal: AbortSignal.timeout(3000),
        headers: { "content-type": "application/json", "x-make-apikey": key, "x-idempotency-key": row.id },
        body: JSON.stringify(payload),
      });
      status = response.ok ? "sent" : "unknown";
    } catch { status = attempted ? "unknown" : "failed"; }
    // Never release an attempted send: Make may have accepted it before a lost response.
    const { error: saveError } = await db.from("make_artisan_order_notices").update({
      status, sent_at: status === "sent" ? new Date().toISOString() : null,
      last_error: status === "sent" ? null : status === "unknown"
        ? "Make no confirmó la recepción; requiere revisión" : "No se pudo preparar el aviso",
    }).eq("id", row.id).eq("status", "sending");
    if (saveError) console.error("[artisan-order-notice] No se pudo registrar el resultado de un aviso");
    return status;
  }));
  return { status: "done" as const, sent: results.filter((s) => s === "sent").length, pending_review: results.filter((s) => s !== "sent").length };
}

export async function notifyArtisansOfConfirmedOrder(orderId: string): Promise<void> {
  try { await dispatchArtisanOrderNotices(orderId); }
  catch { console.error("[artisan-order-notice] Aviso pendiente de revisión; el pedido sigue confirmado"); }
}
