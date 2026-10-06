import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Starts a Mercado Pago Checkout Pro payment for one of the caller's unpaid orders.
 * Card (with the installments Mercado Pago offers), Yape and other methods are handled
 * on Mercado Pago's secure page; AYNI never receives card data or Yape codes.
 */
export const startPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid(), origin: z.string().url() }).parse(d))
  .handler(async ({ data, context }) => {
    const token = process.env["MERCADOPAGO_ACCESS_TOKEN"];
    if (!token) return { configured: false as const };

    const { data: order, error } = await context.supabase
      .from("orders")
      .select("id, order_number, status, buyer_id, shipping_cost, payment_method, order_items(product_name, unit_price, quantity)")
      .eq("id", data.orderId)
      .single();
    if (error || !order || order.buyer_id !== context.userId) throw new Error("Pedido no encontrado");
    if (order.status !== "pending") throw new Error("Este pedido ya no está pendiente de pago");

    const origin = new URL(data.origin).origin;
    const back = `${origin}/mi-cuenta/pedidos/${order.id}`;
    const items = order.order_items.map((i) => ({
      title: i.product_name,
      quantity: i.quantity,
      unit_price: Number(i.unit_price),
      currency_id: "PEN",
    }));
    if (Number(order.shipping_cost) > 0)
      items.push({ title: "Envío", quantity: 1, unit_price: Number(order.shipping_cost), currency_id: "PEN" });

    const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items,
        external_reference: order.id,
        statement_descriptor: "AYNI",
        back_urls: { success: back, pending: back, failure: back },
        auto_return: "approved",
        notification_url: `${origin}/api/public/mercadopago`,
        payment_methods: { installments: 12 },
      }),
    });
    if (!res.ok) {
      console.error("Mercado Pago preference error", res.status, await res.text());
      throw new Error("No se pudo iniciar el pago");
    }
    const pref = (await res.json()) as { id: string; init_point: string };
    return { configured: true as const, url: pref.init_point };
  });
