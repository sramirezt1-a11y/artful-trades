import { purchaseConfirmationPayload, purchaseWebhookTarget } from "./purchase-confirmation";

// Internal-only: called after the existing authenticated demo payment succeeds.
export async function dispatchPurchaseConfirmation(orderId: string) {
  const key = process.env["MAKE_PURCHASE_API_KEY"];
  const target = purchaseWebhookTarget(process.env["MAKE_PURCHASE_WEBHOOK_URL"] ?? "");
  if (!key || !target) return { status: "unconfigured" as const };
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: rows, error } = await db.rpc("claim_make_purchase_confirmation", { _order_id: orderId });
  if (error) throw new Error("No se pudo reservar la confirmación");
  const event = rows?.[0];
  if (!event) return { status: "skipped" as const };
  let status: "sent" | "failed" | "unknown" = "failed";
  let attempted = false;
  try {
    // No contact or product data comes from the browser. The buyer is the order owner.
    const { data: buyer, error: contactError } = await db.auth.admin.getUserById(event.buyer_id);
    if (contactError || !buyer.user?.email) throw new Error("Correo no disponible");
    const payload = purchaseConfirmationPayload.parse({
      evento_id: event.id, pedido_id: event.order_id, numero_pedido: event.order_number,
      comprador_correo: buyer.user.email, productos: event.products, fecha: event.confirmed_at,
    });
    attempted = true;
    const response = await fetch(target, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(3000),
      headers: { "content-type": "application/json", "x-make-apikey": key, "x-idempotency-key": event.id },
      body: JSON.stringify(payload),
    });
    status = response.ok ? "sent" : "unknown";
  } catch { status = attempted ? "unknown" : "failed"; }
  // Never release an attempted send: Make may have accepted it before a lost response.
  const { error: saveError } = await db.from("make_purchase_confirmations").update({
    status, sent_at: status === "sent" ? new Date().toISOString() : null,
    last_error: status === "sent" ? null : status === "unknown"
      ? "Make no confirmó la recepción; requiere revisión" : "No se pudo preparar la confirmación",
  }).eq("id", event.id).eq("status", "sending");
  if (saveError) throw new Error("No se pudo registrar la confirmación");
  return { status };
}

export async function notifySimulatedPurchase(orderId: string): Promise<void> {
  try { await dispatchPurchaseConfirmation(orderId); }
  catch { console.error("[purchase-confirmation] Envío pendiente de revisión; la compra sigue confirmada"); }
}