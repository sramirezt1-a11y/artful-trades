import { createFileRoute } from "@tanstack/react-router";
import { abandonedCartsQuerySchema, pendingCartsActionSchema } from "@/lib/abandoned-cart-reminders";

const noStore = { "Cache-Control": "no-store" };

export const Route = createFileRoute("/api/public/make-abandoned-carts")({
  server: { handlers: { POST: async ({ request }) => {
    const { authenticateMakeRequest } = await import("@/lib/make.server");
    const denied = await authenticateMakeRequest(request);
    if (denied) return denied;
    const body: unknown = await request.json().catch(() => null);
    const action = body && typeof body === "object" && "accion" in body ? pendingCartsActionSchema.safeParse(body) : null;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      if (action) {
        if (!action.success) return new Response("Consulta no válida", { status: 400 });
        const input = action.data;
        if (input.accion === "consultar") {
          const { data, error } = await supabaseAdmin.rpc("make_abandoned_carts_pending", { _inactive_hours: input.horas });
          if (error) throw error;
          return Response.json({ carritos: data ?? [] }, { headers: noStore });
        }
        const { data, error } = await supabaseAdmin.rpc("mark_abandoned_cart_reminder_sent", {
          _carrito_id: input.carrito_id, _ultima_actividad: input.ultima_actividad });
        if (error) throw error;
        const row = data?.[0];
        return Response.json(row ? { marcado: true, ...row } : { marcado: false }, { status: row ? 200 : 409, headers: noStore });
      }
      const parsed = abandonedCartsQuerySchema.safeParse(body);
      if (!parsed.success) return new Response("Consulta no válida", { status: 400 });
      const { data, error } = await supabaseAdmin.rpc("make_abandoned_carts", { _inactive_hours: parsed.data._inactive_hours ?? 24 });
      if (error) throw error;
      return Response.json({ carritos: data ?? [] }, { headers: noStore });
    } catch { return new Response("No se pudo consultar los carritos", { status: 503 }); }
  } } },
});
