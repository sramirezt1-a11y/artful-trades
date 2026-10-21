import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CheckCircle2, Clock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PickupOrderInfo } from "@/components/PickupOrderInfo";
import { OrderTotals } from "@/components/OrderTotals";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatPEN } from "@/lib/catalog";
import { orderStatusLabel, paymentLabel, TRACKING_STEPS } from "@/lib/orders";
import { startPayment } from "@/lib/payments.functions";
import { ReviewButton } from "@/components/Reviews";

export const Route = createFileRoute("/mi-cuenta/pedidos/$id")({
  head: () => ({
    meta: [
      { title: "Detalle del pedido — AYNI" },
      { name: "description", content: "Estado y seguimiento de tu pedido en AYNI." },
      { property: "og:title", content: "Detalle del pedido — AYNI" },
      { property: "og:description", content: "Estado y seguimiento de tu pedido en AYNI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrderDetail,
});

const fmt = (d: string) => new Date(d).toLocaleString("es-PE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function OrderDetail() {
  const { id } = Route.useParams();
  const pay = useServerFn(startPayment);
  const [paying, setPaying] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["buyer-order", id],
    refetchInterval: 30000,
    queryFn: async () => {
      const { data: o, error } = await supabase
        .from("orders")
        .select("*, order_items(id, product_id, artisan_id, product_name, unit_price, quantity), reviews(product_id)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!o) return null;
      const { data: ev } = await supabase.from("order_status_events").select("status, created_at").eq("order_id", id).order("created_at");
      const loc = o.delivery_district_code
        ? (await supabase.from("ubigeo_districts").select("name, province:ubigeo_provinces(name, department:ubigeo_departments(name))").eq("code", o.delivery_district_code).maybeSingle()).data
        : null;
      return { o, events: ev ?? [], loc };
    },
  });

  if (isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  if (!data) return <p className="text-muted-foreground">Pedido no encontrado.</p>;
  const { o, events, loc } = data;
  const when = new Map(events.map((e) => [e.status, e.created_at]));
  const currentIdx = TRACKING_STEPS.indexOf(o.status as (typeof TRACKING_STEPS)[number]);
  const paid = o.status !== "pending" && o.status !== "cancelled";

  async function retryPay() {
    setPaying(true);
    try {
      const res = await pay({ data: { orderId: o.id, origin: window.location.origin } });
      if (res.configured) window.location.href = res.url;
      else toast.info("El pago en línea aún no está activado en AYNI.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo iniciar el pago");
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="space-y-6">
      {paid ? (
        <div className="rounded-2xl border border-secondary/40 bg-secondary/10 p-6">
          <CheckCircle2 className="h-8 w-8 text-secondary" />
          <h1 className="mt-2 font-display text-3xl font-semibold text-earth">¡Compra confirmada!</h1>
          <p className="text-muted-foreground">Pedido #{o.order_number} · {fmt(o.paid_at ?? o.created_at)}</p>
          {(o.status === "delivered" || o.status === "completed") && (
            <div className="mt-4">
              <ReviewButton orderId={o.id} lines={o.order_items} reviewed={o.reviews.map((r) => r.product_id)} />
            </div>
          )}
        </div>
      ) : o.status === "pending" ? (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6">
          <Clock className="h-8 w-8 text-primary" />
          <h1 className="mt-2 font-display text-3xl font-semibold text-earth">Pedido #{o.order_number} — Pago pendiente</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Aún no recibimos la confirmación de tu pago. El seguimiento aparecerá cuando Mercado Pago confirme el pago.
          </p>
          <Button className="mt-4" disabled={paying} onClick={retryPay}>{paying ? "Abriendo…" : "Pagar ahora"}</Button>
        </div>
      ) : (
        <h1 className="font-display text-3xl font-semibold text-earth">Pedido #{o.order_number} — {orderStatusLabel[o.status]}</h1>
      )}

      {paid && o.shipping_zone !== "pickup" && (
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-2xl font-semibold text-earth">Seguimiento</h2>
          <ol className="mt-6 flex flex-col gap-0 md:flex-row">
            {TRACKING_STEPS.map((s, i) => {
              const done = currentIdx >= 0 && i < currentIdx;
              const now = i === currentIdx;
              const last = i === TRACKING_STEPS.length - 1;
              return (
                <li key={s} className="relative flex gap-3 pb-6 md:flex-1 md:flex-col md:items-center md:pb-0 md:text-center">
                  {!last && <span className={`absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5 md:left-[calc(50%+14px)] md:top-[13px] md:h-0.5 md:w-[calc(100%-28px)] ${done ? "bg-secondary" : "bg-border"}`} />}
                  <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-secondary text-secondary-foreground" : now ? "bg-primary text-primary-foreground ring-4 ring-primary/20" : "border-2 border-border bg-card text-muted-foreground"}`}>
                    {done ? <Check className="h-4 w-4" /> : i + 1}
                  </span>
                  <span className="md:mt-2">
                    <span className={`block text-sm ${now ? "font-semibold text-primary" : done ? "font-medium text-earth" : "text-muted-foreground"}`}>{orderStatusLabel[s]}</span>
                    {when.get(s) && <span className="block text-xs text-muted-foreground">{fmt(when.get(s)!)}</span>}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">Última actualización: <span className="text-earth">{fmt(events.at(-1)?.created_at ?? o.updated_at)}</span></p>
          {o.payment_provider === "demo" && <p className="mt-1 text-xs text-muted-foreground">Compra realizada en modo demostración. No se realizó ningún cobro.</p>}
          {o.shipping_eta && <p className="mt-4 text-xs text-muted-foreground">Tiempo estimado de entrega: {o.shipping_eta} desde el envío.</p>}
          {o.tracking_code && <p className="mt-1 text-xs">Código de seguimiento: {o.carrier} {o.tracking_code}</p>}
        </section>
      )}

      <PickupOrderInfo orderId={o.id} />
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-3 font-display text-xl font-semibold text-earth">Productos</h2>
          <ul className="mb-4 space-y-1 text-sm">
            {o.order_items.map((i) => (
              <li key={i.id} className="flex justify-between"><span>{i.product_name} × {i.quantity}</span><span>{formatPEN(Number(i.unit_price) * i.quantity)}</span></li>
            ))}
          </ul>
          <OrderTotals subtotal={Number(o.subtotal)} shipping={Number(o.shipping_cost)} />
        </section>
        <section className="space-y-4 rounded-2xl border border-border bg-card p-6 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Dirección de entrega</p>
            <p className="font-medium">{o.ship_label || "Dirección"}</p>
            <p>{o.ship_address_line}{o.ship_address_number ? ` ${o.ship_address_number}` : ""}</p>
            {loc && <p className="text-muted-foreground">{loc.name}, {loc.province?.name}, {loc.province?.department?.name}</p>}
            {o.ship_reference && <p className="text-xs text-muted-foreground">Ref.: {o.ship_reference}</p>}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Método de pago</p>
            <p>{paymentLabel(o.payment_method, o.card_type)}</p>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button asChild variant="outline"><Link to="/mi-cuenta/pedidos">Ver todos mis pedidos</Link></Button>
            <Button asChild variant="ghost"><Link to="/catalogo">Seguir explorando AYNI</Link></Button>
          </div>
        </section>
      </div>
    </div>
  );
}
