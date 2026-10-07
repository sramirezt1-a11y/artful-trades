import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Package } from "lucide-react";
import { PanelEmpty } from "@/components/PanelEmpty";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatPEN } from "@/lib/catalog";
import { orderStatusLabel } from "@/lib/orders";
import { ReviewButton } from "@/components/Reviews";

export const Route = createFileRoute("/mi-cuenta/pedidos/")({
  head: () => ({
    meta: [
      { title: "Mis pedidos — AYNI" },
      { name: "description", content: "Historial y seguimiento de tus pedidos en AYNI." },
      { property: "og:title", content: "Mis pedidos — AYNI" },
      { property: "og:description", content: "Historial y seguimiento de tus pedidos en AYNI." },
    ],
  }),
  component: MisPedidos,
});

function MisPedidos() {
  const { user } = useAuth();
  const { data = [], isLoading } = useQuery({
    queryKey: ["buyer-orders", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, order_number, created_at, status, total, ship_address_line, delivery_district_code, order_items(product_id, artisan_id, product_name, quantity), reviews(product_id)")
        .eq("buyer_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  if (!data.length)
    return (
      <PanelEmpty
        title="Mis pedidos"
        icon={Package}
        message="Aún no tienes pedidos."
        hint="Cuando realices una compra, aquí podrás seguir su estado."
        action={<Button asChild><Link to="/catalogo">Explorar el catálogo</Link></Button>}
      />
    );

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">Mis pedidos</h1>
      <div className="mt-8 space-y-3">
        {data.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="min-w-[110px]">
              <p className="font-display text-lg font-semibold text-earth">#{o.order_number}</p>
              <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString("es-PE")}</p>
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate">{o.order_items.map((i) => `${i.product_name} ×${i.quantity}`).join(", ")}</p>
              <p className="truncate text-xs text-muted-foreground">{o.ship_address_line}</p>
            </div>
            <p className="font-semibold text-primary">{formatPEN(Number(o.total))}</p>
            {o.status === "pending" ? (
              <Badge variant="outline">Pago pendiente</Badge>
            ) : o.status === "cancelled" ? (
              <Badge variant="outline">{orderStatusLabel[o.status]}</Badge>
            ) : (
              <Badge variant="secondary">Compra confirmada · {orderStatusLabel[o.status]}</Badge>
            )}
            <Button asChild size="sm" variant="outline">
              <Link to="/mi-cuenta/pedidos/$id" params={{ id: o.id }}>Ver pedido</Link>
            </Button>
            {(o.status === "delivered" || o.status === "completed") && (
              <ReviewButton orderId={o.id} lines={o.order_items} reviewed={o.reviews.map((r) => r.product_id)} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
