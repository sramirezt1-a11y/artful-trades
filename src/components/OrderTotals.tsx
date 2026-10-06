import { formatPEN } from "@/lib/catalog";

export function OrderTotals({ subtotal, shipping, note }: { subtotal: number; shipping: number | null; note?: string | null }) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between"><dt className="text-muted-foreground">Productos</dt><dd>{formatPEN(subtotal)}</dd></div>
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Envío</dt>
        <dd>{shipping == null ? "Elige una dirección" : formatPEN(shipping)}</dd>
      </div>
      {note && <p className="text-xs text-muted-foreground">Llega en {note}</p>}
      <div className="flex justify-between border-t border-border pt-3 font-display text-xl font-semibold text-earth">
        <dt>Total</dt><dd>{formatPEN(subtotal + (shipping ?? 0))}</dd>
      </div>
    </dl>
  );
}
