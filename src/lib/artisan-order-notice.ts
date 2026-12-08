import { z } from "zod";

export const DELIVERY_MODE = { pickup: "Recojo en taller", delivery: "Envío a domicilio" } as const;

// Exactly what Make receives for one artisan of one confirmed order.
export const artisanOrderNoticePayload = z.object({
  evento_id: z.string().uuid(),
  pedido_id: z.string().uuid(),
  numero_pedido: z.number().int().positive(),
  artesano_nombre: z.string().trim().min(1).max(300),
  artesano_correo: z.string().email(),
  comprador_nombre: z.string().trim().min(1).max(300),
  productos: z.array(z.object({ nombre: z.string().min(1).max(500), cantidad: z.number().int().positive() }).strict()).min(1).max(1000),
  subtotal: z.number().finite().nonnegative(),
  modalidad_entrega: z.enum([DELIVERY_MODE.pickup, DELIVERY_MODE.delivery]),
  fecha_recojo: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/).nullable(),
  hora_recojo: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  direccion_envio: z.string().trim().min(1).max(1000).nullable(),
  referencia: z.string().trim().min(1).max(500).nullable(),
}).strict().superRefine((v, ctx) => {
  const pickup = v.modalidad_entrega === DELIVERY_MODE.pickup;
  // Each mode carries only its own data: pickup a date and time, delivery an address.
  if (pickup ? !v.fecha_recojo || !v.hora_recojo || v.direccion_envio || v.referencia : !v.direccion_envio || v.fecha_recojo || v.hora_recojo)
    ctx.addIssue({ code: "custom", message: "Datos de entrega incompletos" });
});
export type ArtisanOrderNoticePayload = z.infer<typeof artisanOrderNoticePayload>;

export type ArtisanOrderNoticeRow = {
  id: string; order_id: string; order_number: number; artisan_name: string; buyer_name: string;
  products: unknown; subtotal: number | string; fulfillment_method: string;
  pickup_at: string | null; ship_address: string | null; ship_reference: string | null;
};

// Peru has a fixed UTC-5 offset; pickup times are shown as the buyer chose them.
export function limaDateTime(instant: string) {
  const d = new Date(new Date(instant).getTime() - 5 * 3600000);
  const two = (n: number) => String(n).padStart(2, "0");
  return { fecha: `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`, hora: `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}` };
}

export function buildArtisanOrderNotice(row: ArtisanOrderNoticeRow, artisanEmail: string): ArtisanOrderNoticePayload {
  const pickup = row.fulfillment_method === "pickup";
  const when = pickup && row.pickup_at ? limaDateTime(row.pickup_at) : null;
  return artisanOrderNoticePayload.parse({
    evento_id: row.id, pedido_id: row.order_id, numero_pedido: Number(row.order_number),
    artesano_nombre: row.artisan_name, artesano_correo: artisanEmail, comprador_nombre: row.buyer_name,
    productos: row.products, subtotal: Number(row.subtotal),
    modalidad_entrega: pickup ? DELIVERY_MODE.pickup : DELIVERY_MODE.delivery,
    fecha_recojo: when?.fecha ?? null, hora_recojo: when?.hora ?? null,
    direccion_envio: pickup ? null : row.ship_address, referencia: pickup ? null : row.ship_reference || null,
  });
}
