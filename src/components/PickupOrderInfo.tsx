import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatPickup, fulfillmentLabel } from "@/lib/pickup";
import { orderStatusLabel } from "@/lib/orders";
export function PickupOrderInfo({ orderId }: { orderId: string }) {
  const { data = [] } = useQuery({ queryKey: ["order-fulfillments", orderId], refetchInterval: 30000, queryFn: async () => {
    const { data, error } = await supabase.from("order_items").select("artisan_id, fulfillment_method, fulfillment_status, pickup_at, pickup_workshop_name, pickup_location, pickup_address").eq("order_id", orderId).not("fulfillment_method", "is", null);
    if (error) throw error;
    return data;
  } });
  const groups = [...new Map(data.map((i) => [i.artisan_id, i])).values()];
  if (!groups.length) return null;
  return <section className="space-y-4 border-t border-border py-4"><h2 className="font-display text-xl font-semibold text-earth">Entrega por taller</h2>{groups.map((i) => <div key={i.artisan_id} className="space-y-1 text-sm"><p className="font-semibold">{i.pickup_workshop_name} · {i.fulfillment_method === "pickup" ? "Recojo en taller · S/ 0.00" : "Envío a domicilio"}</p><p className="text-primary">{fulfillmentLabel(i.fulfillment_status ?? "", i.fulfillment_method ?? "") ?? orderStatusLabel[i.fulfillment_status ?? "pending"]}</p>{i.pickup_at && <><p>{formatPickup(i.pickup_at)} · Hora de Perú</p><p className="text-muted-foreground">{i.pickup_location}</p><p>{i.pickup_address}</p>{new Date(i.pickup_at).getTime() <= Date.now() && !["ready", "delivered"].includes(i.fulfillment_status ?? "") && <p className="text-destructive">El pedido aún no está listo. Coordina otro horario con el taller.</p>}</>}</div>)}</section>;
}
