import { MAKE_MAX_ATTEMPTS, type MakeOrderPayload } from "./make";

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
    if (!res.ok) error = `Make respondió ${res.status}: ${(await res.text()).slice(0, 200)}`;
  } catch (e) {
    error = `Sin respuesta de Make: ${e instanceof Error ? e.message : "error"}`;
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
