import { formatPEN } from "@/lib/catalog";
import { commissionTotals } from "@/lib/sales";

/** Per-sale money split for the artisan: products, separate shipping, AYNI 10% and earnings. */
export function MoneyBreakdown({ lines, shipping }: { lines: { unit_price: number | string; quantity: number }[]; shipping: number }) {
  const t = commissionTotals(lines.map((l) => ({ unit_price: Number(l.unit_price), quantity: l.quantity })));
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border pt-3 text-sm sm:grid-cols-4">
      <div><dt className="text-xs text-muted-foreground">Subtotal de productos</dt><dd className="font-medium text-earth">{formatPEN(t.subtotal)}</dd></div>
      <div><dt className="text-xs text-muted-foreground">Envío (sin comisión)</dt><dd className="text-muted-foreground">{formatPEN(shipping)}</dd></div>
      <div><dt className="text-xs text-muted-foreground">Comisión AYNI (10%)</dt><dd className="font-medium text-earth">− {formatPEN(t.commission)}</dd></div>
      <div><dt className="text-xs text-muted-foreground">Tu ganancia</dt><dd className="font-semibold text-primary">{formatPEN(t.earnings)}</dd></div>
    </dl>
  );
}
