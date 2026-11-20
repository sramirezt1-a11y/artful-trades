import { z } from "zod";

export const stockAlertPayload = z.object({
  tipo: z.literal("stock_bajo"),
  evento_id: z.string().uuid(),
  producto_id: z.string().uuid(),
  producto_nombre: z.string().min(1),
  stock: z.number().int().min(0).max(3),
  artesano_id: z.string().uuid(),
  artesano_nombre: z.string(),
  artesano_correo: z.string().email(),
  fecha: z.string().datetime({ offset: true }),
});

export function stockWebhookTarget(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /^hook\.[a-z0-9-]+\.make\.com$/.test(url.hostname)
      && !url.username && !url.password && !url.port && !url.hash && url.pathname.length > 1 ? url : null;
  } catch { return null; }
}