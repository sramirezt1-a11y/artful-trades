import { z } from "zod";

export const abandonedCartsQuerySchema = z.object({
  _inactive_hours: z.number().min(24).max(8760).default(24),
}).strict();

export const cartReminderSchema = z.discriminatedUnion("accion", [
  z.object({
    accion: z.literal("reservar"),
    usuario_id: z.string().uuid(),
    ultima_actividad: z.string().datetime({ offset: true }),
  }).strict(),
  z.object({
    accion: z.literal("confirmar"),
    usuario_id: z.string().uuid(),
    reserva_id: z.string().uuid(),
  }).strict(),
]);

export async function handleCartReminderRequest(request: Request): Promise<Response> {
  const { authenticateMakeRequest } = await import("./make.server");
  const denied = await authenticateMakeRequest(request);
  if (denied) return denied;
  const parsed = cartReminderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response("Solicitud no válida", { status: 400 });
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const input = parsed.data;
    if (input.accion === "reservar") {
      const { data, error } = await supabaseAdmin.rpc("reserve_abandoned_cart_reminder", {
        _usuario_id: input.usuario_id,
        _ultima_actividad: input.ultima_actividad,
        _reserva_id: crypto.randomUUID(),
      });
      if (error) throw error;
      const row = data?.[0];
      return Response.json(row ? { reservado: true, ...row } : { reservado: false }, {
        status: row ? 200 : 409, headers: { "Cache-Control": "no-store" },
      });
    }
    const { data, error } = await supabaseAdmin.rpc("confirm_abandoned_cart_reminder", {
      _usuario_id: input.usuario_id, _reserva_id: input.reserva_id,
    });
    if (error) throw error;
    const row = data?.[0];
    return Response.json(row ? { confirmado: true, ...row } : { confirmado: false }, {
      status: row ? 200 : 409, headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return new Response("No se pudo registrar el recordatorio", { status: 503 });
  }
}
// Temporary two-minute default; requests without `accion` keep the original 24h behaviour.
export const pendingCartsActionSchema = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("consultar"), horas: z.number().min(2 / 60).max(8760).default(2 / 60) }).strict(),
  z.object({
    accion: z.literal("marcar_enviado"),
    carrito_id: z.string().uuid(),
    ultima_actividad: z.string().datetime({ offset: true }),
  }).strict(),
]);
