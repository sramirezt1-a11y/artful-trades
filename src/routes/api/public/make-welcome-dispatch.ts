import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/make-welcome-dispatch")({
  server: { handlers: {
    POST: async ({ request }) => {
      const denied = await authenticateCronRequest(request);
      if (denied) return denied;
      const { dispatchWelcomes } = await import("@/lib/welcome.server");
      try { return Response.json(await dispatchWelcomes()); }
      catch { return Response.json({ error: "No se pudieron procesar las bienvenidas" }, { status: 500 }); }
    },
  } },
});
