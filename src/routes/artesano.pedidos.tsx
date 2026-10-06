import { createFileRoute } from "@tanstack/react-router";
import { Receipt } from "lucide-react";
import { useState } from "react";
import { PanelEmpty } from "@/components/PanelEmpty";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { orderStatusLabel, useMyOrderItems } from "@/lib/artisan";
import { formatPEN } from "@/lib/catalog";

export const Route = createFileRoute("/artesano/pedidos")({
  head: () => ({
    meta: [
      { title: "Pedidos del taller — AYNI" },
      { name: "description", content: "Pedidos recibidos por tu taller en AYNI." },
      { property: "og:title", content: "Pedidos del taller — AYNI" },
      { property: "og:description", content: "Pedidos recibidos por tu taller en AYNI." },
    ],
  }),
  component: Pedidos,
});

const fmtDate = (d: string) => new Date(d).toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" });

function Pedidos() {
  const { data = [], isLoading } = useMyOrderItems();
  const [open, setOpen] = useState<string | null>(null);
  if (isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  if (!data.length)
    return (
      <PanelEmpty
        title="Mis pedidos"
        icon={Receipt}
        message="Todavía no tienes pedidos."
        hint="Cuando los compradores compren tus productos, verás aquí cada pedido con su estado."
      />
    );

  const groups = new Map<string, typeof data>();
  data.forEach((l) => groups.set(l.order_id, [...(groups.get(l.order_id) ?? []), l]));
  const detail = open ? groups.get(open) : null;

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">Mis pedidos</h1>
      <div className="mt-8 space-y-3">
        {[...groups.entries()].map(([id, lines]) => {
          const f = lines[0]!;
          const total = lines.reduce((s, l) => s + Number(l.unit_price) * l.quantity, 0);
          return (
            <div key={id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-5">
              <div className="min-w-[120px]">
                <p className="font-display text-lg font-semibold text-earth">#{f.order_number}</p>
                <p className="text-xs text-muted-foreground">{fmtDate(f.order_date)}</p>
              </div>
              <p className="flex-1 text-sm">
                {lines.map((l) => `${l.product_name} ×${l.quantity}`).join(", ")}
              </p>
              <p className="font-semibold text-primary">{formatPEN(total)}</p>
              <Badge variant="outline">{orderStatusLabel[f.status]}</Badge>
              <Button size="sm" variant="outline" onClick={() => setOpen(id)}>Ver detalle</Button>
            </div>
          );
        })}
      </div>
      <Dialog open={!!detail} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-2xl">Pedido #{detail[0]!.order_number}</DialogTitle>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-muted-foreground">Fecha de compra</dt><dd>{fmtDate(detail[0]!.order_date)}</dd>
                <dt className="text-muted-foreground">Estado</dt><dd>{orderStatusLabel[detail[0]!.status]}</dd>
                <dt className="text-muted-foreground">Entrega</dt><dd>{detail[0]!.location ?? "—"}</dd>
              </dl>
              <table className="mt-2 w-full text-sm">
                <thead className="text-left text-muted-foreground">
                  <tr><th className="py-1">Producto</th><th>Cant.</th><th>Precio</th><th className="text-right">Total</th></tr>
                </thead>
                <tbody>
                  {detail.map((l) => (
                    <tr key={l.id} className="border-t border-border">
                      <td className="py-2">{l.product_name}</td>
                      <td>{l.quantity}</td>
                      <td>{formatPEN(Number(l.unit_price))}</td>
                      <td className="text-right">{formatPEN(Number(l.unit_price) * l.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
