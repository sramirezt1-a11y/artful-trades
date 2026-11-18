import { createFileRoute } from "@tanstack/react-router";
import { abandonedCartsQuerySchema } from "@/lib/abandoned-cart-reminders";

export const Route = createFileRoute("/api/public/make-abandoned-carts")({
  server: { handlers: { POST: async ({ request }) => {
    const { authenticateMakeRequest } = await import("@/lib/make.server");
    const denied = await authenticateMakeRequest(request);
    if (denied) return denied;
    const parsed = abandonedCartsQuerySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return new Response("Consulta no válida", { status: 400 });
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin.rpc("make_abandoned_carts", { _inactive_hours: parsed.data._inactive_hours ?? 24 });
      if (error) throw error;
      return Response.json({ carritos: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
    } catch { return new Response("No se pudo consultar los carritos", { status: 503 }); }
  } } },
});
