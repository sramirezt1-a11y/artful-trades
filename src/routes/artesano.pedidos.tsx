import { createFileRoute } from "@tanstack/react-router";
import { Receipt } from "lucide-react";
import { useEffect, useState } from "react";
import { PanelEmpty } from "@/components/PanelEmpty";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMyOrderItems } from "@/lib/artisan";
import { artisanNextOptions, orderStatusLabel } from "@/lib/orders";
import { formatPEN } from "@/lib/catalog";
import { commissionTotals } from "@/lib/sales";
import { MoneyBreakdown } from "@/components/MoneyBreakdown";
import { formatPickup, fulfillmentLabel, fulfillmentNext } from "@/lib/pickup";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/artesano/pedidos")({
  head: () => ({
    meta: [
      { title: "Pedidos del taller — AYNI" },
      { name: "description", content: "Pedidos recibidos por tu taller en AYNI." },
      { property: "og:title", content: "Pedidos del taller — AYNI" },
      { property: "og:description", content: "Pedidos recibidos por tu taller en AYNI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { pedido?: string } =>
    typeof s["pedido"] === "string" ? { pedido: s["pedido"] } : {},
  component: Pedidos,
});

const fmtDate = (d: string) => new Date(d).toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" });

function Pedidos() {
  const { data = [], isLoading } = useMyOrderItems();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [delayMessage, setDelayMessage] = useState("");
  const qc = useQueryClient();
  const { pedido } = Route.useSearch();
  const navigate = Route.useNavigate();
  useEffect(() => {
    if (pedido && data.some((l) => l.order_id === pedido)) setOpen(pedido);
  }, [pedido, data]);
  const closeDetail = () => {
    setOpen(null);
    if (pedido) navigate({ search: {}, replace: true });
  };
  async function advance(orderId: string, status: string): Promise<void> {
    setBusy(orderId);
    const { error } = await supabase.rpc("artisan_update_order_status", { _order_id: orderId, _status: status });
    setBusy(null);
    if (error) {
      toast.error("No se pudo actualizar el estado");
      return;
    }
    toast.success(`Pedido marcado como «${orderStatusLabel[status]}»`);
    qc.invalidateQueries({ queryKey: ["my-order-items"] });
  }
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
          const f = lines[0];
          if (!f) return null;
          const next = f.fulfillment_method ? fulfillmentNext(f.status, f.fulfillment_method) : artisanNextOptions(f.status);
          const total = commissionTotals(lines).subtotal;
          return (
            <div key={id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-5">
              <div className="min-w-[120px]">
                <p className="font-display text-lg font-semibold text-earth">#{f.order_number}</p>
                <p className="text-xs text-muted-foreground">{fmtDate(f.order_date)}</p>
              </div>
              <p className="flex-1 text-sm">
                {lines.map((l) => `${l.product_name} ×${l.quantity}`).join(", ")}
                {f.pickup_at && <span className="mt-1 block text-xs text-muted-foreground">Recojo: {formatPickup(f.pickup_at)} · Hora de Perú</span>}
                {!f.pickup_at && f.status !== "pending" && f.order?.ship_address_line && <span className="mt-1 block text-xs text-muted-foreground">Envío a domicilio: {f.order.ship_address_line} {f.order.ship_address_number ?? ""}{f.location ? `, ${f.location}` : ""}</span>}
              </p>
              <p className="font-semibold text-primary">{formatPEN(total)}</p>
              <Badge variant="outline">{fulfillmentLabel(f.status, f.fulfillment_method ?? "delivery") ?? orderStatusLabel[f.status]}</Badge>
              {next.length > 0 && (
                <select
                  aria-label="Actualizar estado"
                  className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                  disabled={busy === id}
                  value=""
                  onChange={(e) => e.target.value && advance(id, e.target.value)}
                >
                  <option value="">Actualizar estado</option>
                  {next.map((s) => <option key={s} value={s}>{fulfillmentLabel(s, f.fulfillment_method ?? "delivery") ?? orderStatusLabel[s]}</option>)}
                </select>
              )}
              <Button size="sm" variant="outline" onClick={() => setOpen(id)}>Ver detalle</Button>
            </div>
          );
        })}
      </div>
      <Dialog open={!!detail} onOpenChange={(o) => !o && closeDetail()}>
        <DialogContent>
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-2xl">Pedido #{detail[0]!.order_number}</DialogTitle>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-muted-foreground">Fecha de compra</dt><dd>{fmtDate(detail[0]!.order_date)}</dd>
                <dt className="text-muted-foreground">Estado</dt><dd>{orderStatusLabel[detail[0]!.status]}</dd>
                <dt className="text-muted-foreground">Entrega</dt><dd>{detail[0]!.fulfillment_method === "pickup" ? "Recojo en taller" : "Envío a domicilio"}</dd>
                <dt className="text-muted-foreground">Destino</dt><dd>{detail[0]!.fulfillment_method === "pickup" ? (detail[0]!.pickup_location ?? "Tu taller") : (detail[0]!.location ?? "—")}</dd>
                {detail[0]!.status !== "pending" && detail[0]!.fulfillment_method !== "pickup" && detail[0]!.order?.recipient_name && (
                  <>
                    <dt className="text-muted-foreground">Entregar a</dt>
                    <dd>{detail[0]!.order.recipient_name} · +51 {detail[0]!.order.recipient_phone}</dd>
                    <dt className="text-muted-foreground">Dirección</dt>
                    <dd>
                      {detail[0]!.order.ship_address_line} {detail[0]!.order.ship_address_number ?? ""}
                      {detail[0]!.order.ship_reference && <span className="block text-xs text-muted-foreground">Ref.: {detail[0]!.order.ship_reference}</span>}
                    </dd>
                  </>
                )}
              </dl>
              {detail[0]?.pickup_at && <div className="space-y-2 border-t border-border pt-3 text-sm">
                <p className="font-semibold">Recojo en taller · {formatPickup(detail[0].pickup_at)} · Hora de Perú</p>
                <p>{detail[0].pickup_address}</p>
                {!["pending", "ready", "delivered", "cancelled"].includes(detail[0].status) && <>
                  {new Date(detail[0].pickup_at).getTime() <= Date.now() && <p className="text-destructive">El horario de recojo venció. Coordina otro horario con el comprador.</p>}
                  <Input aria-label="Mensaje para coordinar otro horario" placeholder="Mensaje para coordinar otro horario" maxLength={500} value={delayMessage} onChange={(e) => setDelayMessage(e.target.value)} />
                  <Button size="sm" variant="outline" disabled={!!busy || delayMessage.trim().length < 3} onClick={async () => {
                    const line = detail[0];
                    if (!line) return;
                    setBusy(line.order_id);
                    const { error } = await supabase.rpc("report_pickup_delay", { _order_id: line.order_id, _note: delayMessage });
                    setBusy(null);
                    if (error) toast.error(error.message);
                    else { toast.success("Aviso enviado al comprador"); setDelayMessage(""); }
                  }}>Notificar demora</Button>
                </>}
              </div>}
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
              <MoneyBreakdown lines={detail} shipping={detail[0]!.shipping_cost} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
