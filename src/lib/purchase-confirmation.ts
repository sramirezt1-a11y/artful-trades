import { z } from "zod";

export const purchaseConfirmationPayload = z.object({
  evento_id: z.string().uuid(),
  pedido_id: z.string().uuid(),
  numero_pedido: z.number().int().positive(),
  comprador_correo: z.string().email(),
  productos: z.array(z.object({ nombre: z.string().min(1).max(500), cantidad: z.number().int().positive() }).strict()).min(1).max(1000),
  fecha: z.string().datetime({ offset: true }),
}).strict();

// Credentials never follow redirects or leave the configured Make HTTPS host.
export function purchaseWebhookTarget(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /^hook\.[a-z0-9-]+\.make\.com$/.test(url.hostname)
      && !url.username && !url.password && !url.port && !url.hash && url.pathname.length > 1 ? url : null;
  } catch { return null; }
}