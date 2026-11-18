import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/make-orders-dispatch")({
  server: { handlers: { POST: async ({ request }) => {
    const denied = await authenticateCronRequest(request);
    if (denied) return denied;
    if (!z.object({ kind: z.literal("confirmed-orders-v2") }).strict().safeParse(await request.json().catch(() => null)).success)
      return new Response("Solicitud no válida", { status: 400 });
    try {
      const { dispatchConfirmedOrders } = await import("@/lib/make.server");
      return Response.json(await dispatchConfirmedOrders(), { headers: { "Cache-Control": "no-store" } });
    }
    catch { return new Response("Envío no disponible", { status: 503 }); }
  } } },
});