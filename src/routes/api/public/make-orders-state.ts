import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/make-orders-state")({
  server: { handlers: { POST: async ({ request }) => {
    const { authenticateMakeRequest, getMakeCurrentState } = await import("@/lib/make.server");
    const denied = await authenticateMakeRequest(request);
    if (denied) return denied;
    const parsed = z.object({ evento_id: z.string().max(73).regex(/^[0-9a-f-]{36}:[0-9a-f-]{36}$/), horas: z.union([z.literal(24), z.literal(48)]) }).strict()
      .safeParse(await request.json().catch(() => null));
    if (!parsed.success) return new Response("Consulta no válida", { status: 400 });
    try {
      const state = await getMakeCurrentState(parsed.data.evento_id, parsed.data.horas);
      return Response.json(state ?? { error: "Pedido no encontrado" }, { status: state ? 200 : 404, headers: { "Cache-Control": "no-store" } });
    } catch { return new Response("No se pudo consultar el pedido", { status: 503 }); }
  } } },
});