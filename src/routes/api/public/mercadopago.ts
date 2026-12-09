import { createFileRoute } from "@tanstack/react-router";

/**
 * Mercado Pago notification. The x-signature header is verified with
 * MERCADOPAGO_WEBHOOK_SECRET first; then we never trust the payload: the payment is re-read
 * from Mercado Pago with our access token, and the order is only marked paid when
 * Mercado Pago itself reports it approved for the full amount.
 */
export const Route = createFileRoute("/api/public/mercadopago")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = process.env["MERCADOPAGO_ACCESS_TOKEN"];
        if (!token) return new Response("not configured", { status: 503 });
        const url = new URL(request.url);
        let body: { type?: string; data?: { id?: string | number } } = {};
        try {
          body = await request.json();
        } catch {
          /* query-string style notification */
        }
        const type = body.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
        const id = String(body.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
        if (type !== "payment" || !/^\d{1,20}$/.test(id)) return new Response("ignored");

        // Only Mercado Pago knows the webhook secret: unsigned or forged calls never reach the provider lookup.
        const { verifyMercadoPagoSignature } = await import("@/lib/mercadopago-signature");
        const signed = await verifyMercadoPagoSignature({
          secret: process.env["MERCADOPAGO_WEBHOOK_SECRET"],
          signatureHeader: request.headers.get("x-signature"),
          requestId: request.headers.get("x-request-id"),
          dataId: id,
        });
        if (!signed) return new Response("unauthorized", { status: 401 });

        const res = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return new Response("lookup failed", { status: 502 });
        const pay = (await res.json()) as { status: string; external_reference?: string; transaction_amount: number; currency_id: string };
        if (pay.status !== "approved" || !pay.external_reference) return new Response("ok");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: order } = await supabaseAdmin.from("orders").select("id, total").eq("id", pay.external_reference).maybeSingle();
        if (!order || pay.currency_id !== "PEN" || Number(pay.transaction_amount) + 0.001 < Number(order.total))
          return new Response("mismatch", { status: 400 });
        const { error } = await supabaseAdmin.rpc("mark_order_paid", { _order_id: order.id, _provider: "mercadopago", _payment_id: id });
        if (error) return new Response("error", { status: 500 });
        const { notifyLowStockAfterPayment } = await import("@/lib/stock-alerts.server");
        await notifyLowStockAfterPayment(order.id);
        const { notifyArtisansOfConfirmedOrder } = await import("@/lib/artisan-order-notice.server");
        await notifyArtisansOfConfirmedOrder(order.id);
        return new Response("ok");
      },
    },
  },
});
