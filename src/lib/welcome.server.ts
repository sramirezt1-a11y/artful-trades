import { WELCOME_MAX_ATTEMPTS, welcomePayload, welcomeRetryDelayMinutes, welcomeWebhookTarget } from "./welcome";

export async function dispatchWelcomes() {
  const target = welcomeWebhookTarget(process.env["MAKE_WELCOME_WEBHOOK_URL"] ?? "");
  if (!target) return { configured: false, sent: 0, retrying: 0 };
  const key = process.env["MAKE_WELCOME_API_KEY"];
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: rows, error } = await db.rpc("claim_welcome_deliveries", { _limit: 20 });
  if (error) throw new Error("No se pudieron reservar las bienvenidas");
  let sent = 0, retrying = 0;
  for (let i = 0; i < (rows ?? []).length; i += 4) {
    await Promise.all((rows ?? []).slice(i, i + 4).map(async (row) => {
      let ok = false;
      try {
        const body = welcomePayload.parse({ nombre: row.full_name, correo: row.email });
        const headers: Record<string, string> = { "content-type": "application/json", "x-idempotency-key": row.id };
        if (key) headers["x-make-apikey"] = key;
        const res = await fetch(target, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(5000),
          headers, body: JSON.stringify(body) });
        ok = res.status >= 200 && res.status < 300;
      } catch { ok = false; }
      // Sent only on a confirmed 2xx; anything else stays pending for a later retry.
      const update = ok
        ? { status: "sent", sent_at: new Date().toISOString(), last_error: null }
        : { status: row.attempts >= WELCOME_MAX_ATTEMPTS ? "failed" : "pending",
            next_attempt_at: new Date(Date.now() + welcomeRetryDelayMinutes(row.attempts) * 60000).toISOString(),
            last_error: "Make no confirmó la recepción" };
      await db.from("welcome_deliveries").update(update).eq("id", row.id).eq("status", "sending");
      if (ok) sent++; else retrying++;
    }));
  }
  return { configured: true, sent, retrying };
}
