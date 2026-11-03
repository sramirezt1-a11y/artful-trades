import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deliverToMake } from "./make.server";

// Controlled test: sends a fictitious order to Make. No order, stock or payment is touched.
// Preview-only and signed-in only, so it can never run on the published site.
export const sendMakeTestEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ testId: z.string().regex(/^PRUEBA-[A-Z0-9-]{1,40}$/) }).parse(d))
  .handler(async ({ data }) => {
    const host = new URL(getRequest().url).hostname;
    const isPreview = host === "localhost" || host === "127.0.0.1" || /^id-preview--[a-z0-9-]+\.lovable\.app$/.test(host);
    if (!isPreview) throw new Error("La prueba de Make solo está disponible en la vista previa.");
    return deliverToMake(
      { pedido_id: data.testId, fecha: new Date().toISOString(), monto: 123.45, estado: "Esperando pago" },
      { orderId: null, isTest: true },
    );
  });
