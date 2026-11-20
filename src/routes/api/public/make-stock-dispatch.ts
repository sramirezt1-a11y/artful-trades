import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/make-stock-dispatch")({
  server: { handlers: {
    POST: async ({ request }) => {
      const { authenticateStockRequest, dispatchStockAlerts } = await import("@/lib/stock-alerts.server");
      const denied = await authenticateStockRequest(request);
      if (denied) return denied;
      const input = z.object({}).strict().safeParse(await request.json().catch(() => null));
      if (!input.success) return Response.json({ error: "Consulta no válida" }, { status: 400 });
      try { return Response.json(await dispatchStockAlerts()); }
      catch { return Response.json({ error: "No se pudieron procesar los avisos" }, { status: 500 }); }
    },
  } },
});