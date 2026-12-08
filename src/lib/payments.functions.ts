import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isDemoPaymentHost, isDemoPreviewHost } from "@/lib/payment-mode";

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
    const host = new URL(origin).hostname;
    if (!(host === "artful-trades.lovable.app" || isDemoPreviewHost(host))) throw new Error("Origen no permitido");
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

/** Public (browser-safe) Mercado Pago key; payments are only offered when both keys exist. */
export const getPaymentConfig = createServerFn({ method: "GET" }).handler(async () => {
  const publicKey = process.env["MERCADOPAGO_PUBLIC_KEY"] ?? null;
  const ready = !!publicKey && !!process.env["MERCADOPAGO_ACCESS_TOKEN"];
  const host = new URL(getRequest().url).hostname;
  return { ready, publicKey: ready ? publicKey : null, demoEnabled: !ready && isDemoPaymentHost(host) };
});

/**
 * Charges one of the caller's pending orders with a one-time token produced by Mercado Pago's
 * secure card fields or Yape SDK. AYNI only receives that token — never card numbers, CVV or
 * Yape codes. The amount always comes from the order in the database; the order is marked paid
 * only when Mercado Pago itself answers "approved".
 */
export const payOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        orderId: z.string().uuid(),
        token: z.string().min(1).max(200),
        paymentMethodId: z.string().min(1).max(50),
        issuerId: z.string().max(50).optional(),
        installments: z.number().int().min(1).max(48),
        identification: z.object({ type: z.string().max(20), number: z.string().max(30) }).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const token = process.env["MERCADOPAGO_ACCESS_TOKEN"];
    if (!token) throw new Error("El pago en línea aún no está activado en AYNI.");
    const { data: order, error } = await context.supabase
      .from("orders")
      .select("id, order_number, status, buyer_id, total")
      .eq("id", data.orderId)
      .single();
    if (error || !order || order.buyer_id !== context.userId) throw new Error("Pedido no encontrado");
    if (order.status !== "pending") return { status: "approved" as const };
    const email = (context.claims as { email?: string }).email;

    const res = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": `${order.id}-${data.token}`,
      },
      body: JSON.stringify({
        transaction_amount: Number(order.total),
        token: data.token,
        description: `Pedido AYNI #${order.order_number}`,
        installments: data.installments,
        payment_method_id: data.paymentMethodId,
        ...(data.issuerId ? { issuer_id: data.issuerId } : {}),
        external_reference: order.id,
        payer: { email, ...(data.identification?.number ? { identification: data.identification } : {}) },
      }),
    });
    const pay = (await res.json()) as { id?: number; status?: string; status_detail?: string; transaction_amount?: number; currency_id?: string };
    if (!res.ok || !pay.id) {
      console.error("Mercado Pago payment error", res.status, pay);
      return { status: "rejected" as const, detail: pay.status_detail ?? "error" };
    }
    if (pay.status === "approved" && pay.currency_id === "PEN" && Number(pay.transaction_amount) + 0.001 >= Number(order.total)) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: e } = await supabaseAdmin.rpc("mark_order_paid", { _order_id: order.id, _provider: "mercadopago", _payment_id: String(pay.id) });
      if (e) throw new Error("Pago aprobado, pero no se pudo actualizar el pedido. Contáctanos.");
      const { notifyLowStockAfterPayment } = await import("@/lib/stock-alerts.server");
      await notifyLowStockAfterPayment(order.id);
      const { notifyArtisansOfConfirmedOrder } = await import("@/lib/artisan-order-notice.server");
      await notifyArtisansOfConfirmedOrder(order.id);
      return { status: "approved" as const };
    }
    if (pay.status === "in_process" || pay.status === "pending") return { status: "in_process" as const };
    return { status: "rejected" as const, detail: pay.status_detail ?? pay.status ?? "rejected" };
  });

/**
 * DEMO mode only (no Mercado Pago keys configured): confirms one of the caller's pending orders
 * without charging anything. Disabled automatically once the real gateway is configured.
 * Receives no card or Yape data at all.
 */
export const payOrderDemo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    if (process.env["MERCADOPAGO_ACCESS_TOKEN"]) throw new Error("El modo demostración está desactivado.");
    // Explicitly authorized AYNI demo hosts; caller ownership remains mandatory.
    const host = new URL(getRequest().url).hostname;
    if (!isDemoPaymentHost(host)) throw new Error("El pago simulado no está disponible en esta dirección.");
    const { data: order, error } = await context.supabase.from("orders").select("id, status, buyer_id").eq("id", data.orderId).single();
    if (error || !order || order.buyer_id !== context.userId) throw new Error("Pedido no encontrado");
    if (order.status !== "pending") return { status: "approved" as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: e } = await supabaseAdmin.rpc("mark_order_paid", { _order_id: order.id, _provider: "demo", _payment_id: `demo-${order.id}` });
    if (e) throw new Error("No se pudo confirmar el pedido demo.");
    const { notifyLowStockAfterPayment } = await import("@/lib/stock-alerts.server");
    await notifyLowStockAfterPayment(order.id);
    const { notifySimulatedPurchase } = await import("@/lib/purchase-confirmation.server");
    await notifySimulatedPurchase(order.id);
    const { notifyArtisansOfConfirmedOrder } = await import("@/lib/artisan-order-notice.server");
    await notifyArtisansOfConfirmedOrder(order.id);
    return { status: "approved" as const };
  });
