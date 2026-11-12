import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock } from "lucide-react";
import { PickupOrderInfo } from "@/components/PickupOrderInfo";
import { OrderTotals } from "@/components/OrderTotals";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatPEN } from "@/lib/catalog";
import { paymentLabel } from "@/lib/orders";

export const Route = createFileRoute("/compra-confirmada/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "¡Compra confirmada! — AYNI" },
      { name: "description", content: "Resumen de tu compra confirmada en AYNI." },
      { property: "og:title", content: "¡Compra confirmada! — AYNI" },
      { property: "og:description", content: "Resumen de tu compra confirmada en AYNI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <ProtectedRoute role="buyer">
      <Confirmed />
    </ProtectedRoute>
  ),
});

function Confirmed() {
  const { id } = Route.useParams();
  const { data: o, isLoading } = useQuery({
    queryKey: ["confirmed-order", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*, order_items(id, product_name, unit_price, quantity)").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data?.delivery_district_code) return data;
      const { data: loc } = await supabase
        .from("ubigeo_districts")
        .select("name, province:ubigeo_provinces(name, department:ubigeo_departments(name))")
        .eq("code", data.delivery_district_code)
        .maybeSingle();
      return { ...data, loc };
    },
  });

  if (isLoading) return <p className="px-4 py-16 text-center text-muted-foreground">Cargando…</p>;
  if (!o) return <p className="px-4 py-16 text-center text-muted-foreground">Pedido no encontrado.</p>;
  const confirmed = o.status !== "pending" && o.status !== "cancelled";
  const loc = "loc" in o ? o.loc : null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <div className="text-center">
        {confirmed ? <CheckCircle2 className="mx-auto h-14 w-14 text-secondary" /> : <Clock className="mx-auto h-14 w-14 text-primary" />}
        <h1 className="mt-3 font-display text-4xl font-semibold text-earth">{confirmed ? "¡Compra realizada!" : "Pago pendiente"}</h1>
        {confirmed && <p className="mt-1 text-lg text-earth">Tu pedido ha sido confirmado.</p>}
        <p className="mt-1 text-muted-foreground">Pedido #{o.order_number} · {new Date(o.paid_at ?? o.created_at).toLocaleString("es-PE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
        {o.payment_provider === "demo" && <p className="mx-auto mt-3 max-w-md rounded-xl bg-muted p-3 text-sm text-muted-foreground"><strong className="block text-earth">Pago simulado exitoso</strong>¡Pedido confirmado! Compra simulada, sin cobro real</p>}
      </div>
      <section className="mt-8 space-y-5 rounded-2xl border border-border bg-card p-6">
        <ul className="divide-y divide-border text-sm">
          {o.order_items.map((i) => (
            <li key={i.id} className="flex justify-between py-2">
              <span>{i.product_name} × {i.quantity}</span>
              <span>{formatPEN(Number(i.unit_price) * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <OrderTotals subtotal={Number(o.subtotal)} shipping={Number(o.shipping_cost)} />
        <div className="grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Dirección de entrega</p>
            <p>{o.ship_address_line}{o.ship_address_number ? ` ${o.ship_address_number}` : ""}</p>
            {loc && <p className="text-muted-foreground">{loc.name}, {loc.province?.name}, {loc.province?.department?.name}</p>}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Método de pago</p>
            <p>{paymentLabel(o.payment_method, o.card_type)}</p>
          </div>
        </div>
      </section>
      <PickupOrderInfo orderId={o.id} />
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg"><Link to="/mi-cuenta/pedidos/$id" params={{ id: o.id }}>Ver seguimiento</Link></Button>
        <Button asChild size="lg" variant="outline"><Link to="/catalogo">Seguir explorando AYNI</Link></Button>
      </div>
    </main>
  );
}
