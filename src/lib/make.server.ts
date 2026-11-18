import { MAKE_MAX_ATTEMPTS, buildMakeArtisanPayload, isNewConfirmedMakeOrder, reminderEligibility, type MakeOrderPayload } from "./make";

type Result = { status: "sent" | "failed" | "skipped"; attempts?: number; error?: string };

// Records the event once (event_key = pedido_id) and sends it to Make.
// Already-sent events are never re-sent; retries reuse the same pedido_id so Make
// can de-duplicate even when a previous response was lost.
export async function deliverToMake(payload: MakeOrderPayload, opts: { orderId: string | null; isTest: boolean }): Promise<Result> {
  const url = process.env["MAKE_WEBHOOK_URL"];
  const key = process.env["MAKE_API_KEY"];
  if (!url || !key) return { status: "failed", error: "Faltan los secretos de Make." };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin;

  const { error: insErr } = await db
    .from("make_order_deliveries")
    .upsert({ event_key: payload.pedido_id, order_id: opts.orderId, is_test: opts.isTest, payload }, { onConflict: "event_key", ignoreDuplicates: true });
  if (insErr) return { status: "failed", error: "No se pudo registrar el envío." };

  const { data: claimed, error: claimErr } = await db.rpc("claim_make_delivery", { _event_key: payload.pedido_id, _max_attempts: MAKE_MAX_ATTEMPTS });
  if (claimErr) return { status: "failed", error: "No se pudo reservar el envío." };
  const row = (claimed ?? [])[0];
  if (!row) return { status: "skipped" }; // already sent, in progress, or out of attempts

  const body = row.payload as MakeOrderPayload; // always send the stored payload
  let error: string | undefined;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-make-apikey": key, "x-idempotency-key": body.pedido_id },
      body: JSON.stringify(body),
    });
    if (!res.ok) error = `Make respondió ${res.status}`;
  } catch {
    error = "Sin respuesta de Make";
  }

  if (error) console.error("[make]", error);
  await db
    .from("make_order_deliveries")
    .update(error
      ? { status: "failed", last_error: error, locked_until: null, updated_at: new Date().toISOString() }
      : { status: "sent", last_error: null, locked_until: null, sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("event_key", body.pedido_id);

  return error ? { status: "failed", attempts: row.attempts, error } : { status: "sent", attempts: row.attempts };
}

// Shared-secret requests are verified before any privileged read; never log credentials or provider bodies.
export async function authenticateMakeRequest(request: Request): Promise<Response | null> {
  const expectedKeys = [process.env["MAKE_API_KEY_NEW"], process.env["MAKE_API_KEY"]]
    .filter((key): key is string => Boolean(key));
  if (expectedKeys.length === 0) return new Response("Conexión no configurada", { status: 503 });
  const supplied = request.headers.get("x-make-apikey") ?? "";
  const { createHash, timingSafeEqual } = await import("node:crypto");
  const digest = (value: string) => createHash("sha256").update(value).digest();
  const suppliedDigest = digest(supplied);
  const matches = expectedKeys.map((key) => timingSafeEqual(suppliedDigest, digest(key)));
  return supplied && matches.some(Boolean) ? null : new Response("No autorizado", { status: 401 });
}

export async function dispatchConfirmedOrders() {
  const url = process.env["MAKE_WEBHOOK_URL"];
  const key = process.env["MAKE_API_KEY"];
  if (!url || !key) return { enabled: false, error: "Faltan las credenciales de Make" };
  let target: URL;
  try { target = new URL(url); } catch { return { enabled: false, error: "URL de Make no válida" }; }
  if (target.protocol !== "https:" || !/^hook\.[a-z0-9-]+\.make\.com$/.test(target.hostname))
    return { enabled: false, error: "Se requiere un webhook HTTPS de Make" };
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: setting, error: settingError } = await db.from("make_sync_settings").select("enabled,enabled_at").eq("id", true).maybeSingle();
  if (settingError) throw new Error("No se pudo comprobar la activación");
  if (!setting?.enabled || !setting.enabled_at) return { enabled: false, sent: 0 };
  const { data: pending, error } = await db.from("make_order_deliveries").select("event_key,order_id,artisan_id")
    .eq("is_test", false).in("status", ["pending", "failed", "sending"]).lt("attempts", MAKE_MAX_ATTEMPTS)
    .gte("created_at", setting.enabled_at)
    .order("created_at").limit(10);
  if (error) throw new Error("No se pudieron consultar los envíos");
  let sent = 0;
  let failed = 0;
  for (const event of pending ?? []) {
    if (!event.order_id || !event.artisan_id) continue;
    const { data: order, error: orderError } = await db.from("orders").select("created_at,paid_at,status,buyer_id").eq("id", event.order_id).maybeSingle();
    if (orderError) throw new Error("No se pudo verificar el pago confirmado");
    if (!order || !isNewConfirmedMakeOrder(order.created_at, order.paid_at, order.status, setting.enabled_at)) continue;
    // Resolve the authenticated account linked to this order, never caller-supplied contact data.
    const { data: buyer, error: buyerError } = await db.auth.admin.getUserById(order.buyer_id);
    if (buyerError || !buyer.user?.email) throw new Error("No se pudo obtener el correo del comprador");
    const { data: claimed, error: claimError } = await db.rpc("claim_make_delivery", { _event_key: event.event_key, _max_attempts: MAKE_MAX_ATTEMPTS });
    if (claimError || !claimed?.[0]) continue;
    // Stored payload preserves the confirmation snapshot across retries.
    const payload = buildMakeArtisanPayload({ ...(claimed[0].payload as unknown as Parameters<typeof buildMakeArtisanPayload>[0]),
      pedido_id: event.order_id, artesano_id: event.artisan_id, comprador_correo: buyer.user.email });
    let successful = false;
    try {
      const response = await fetch(target, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(4000),
        headers: { "content-type": "application/json", "x-make-apikey": key, "x-idempotency-key": event.event_key },
        body: JSON.stringify(payload) });
      successful = response.ok;
    } catch { /* Only store a generic failure, never provider echoes of private fields. */ }
    const { error: saveError } = await db.from("make_order_deliveries").update({ status: successful ? "sent" : "failed",
      locked_until: null, last_error: successful ? null : "Make no confirmó el envío",
      sent_at: successful ? new Date().toISOString() : null, updated_at: new Date().toISOString() }).eq("event_key", event.event_key);
    if (saveError) throw new Error("No se pudo registrar el resultado del envío");
    if (successful) sent++; else failed++;
  }
  return { enabled: true, sent, failed };
}

export async function getMakeCurrentState(eventKey: string, hours: 24 | 48) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: delivery, error } = await db.from("make_order_deliveries").select("order_id,artisan_id")
    .eq("event_key", eventKey).eq("is_test", false).eq("status", "sent").maybeSingle();
  if (error) throw new Error("No se pudo consultar el envío");
  if (!delivery?.order_id || !delivery.artisan_id) return null;
  const { data, error: stateError } = await db.rpc("make_order_current_state", { _order_id: delivery.order_id, _artisan_id: delivery.artisan_id });
  if (stateError) throw new Error("No se pudo consultar el pedido");
  const state = data?.[0];
  if (!state) return null;
  return { ...buildMakeArtisanPayload({ ...state, artesano_id: delivery.artisan_id }), sin_gestionar: state.sin_gestionar,
    enviar_recordatorio: reminderEligibility(state.fecha, state.sin_gestionar, hours), horas: hours };
}
