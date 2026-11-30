import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { PanelEmpty } from "@/components/PanelEmpty";
import { OrderTotals } from "@/components/OrderTotals";
import { Button } from "@/components/ui/button";
import { formatPEN, useImageUrls } from "@/lib/catalog";
import { useCart, useCartActions, useMyAddresses, useQuote } from "@/lib/orders";

export function CartView() {
  const { data: items = [], isLoading } = useCart();
  const { setQty, remove } = useCartActions();
  const { data: addresses = [] } = useMyAddresses();
  const def = addresses.find((a) => a.is_default) ?? addresses[0];
  const cartKey = items.map((i) => `${i.id}:${i.quantity}`).join(",");
  const quote = useQuote(def?.id, cartKey);
  const artisanIds = [...new Set(items.map((i) => i.product!.artisan_id))];
  const artisans = useQuery({
    queryKey: ["cart-artisans", artisanIds.join(",")],
    enabled: artisanIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("public_artisans").select("artisan_id, workshop_name").in("artisan_id", artisanIds);
      return new Map((data ?? []).map((a) => [a.artisan_id, a.workshop_name]));
    },
  });
  const imgs = useImageUrls(items.map((i) => i.product!.main_image_path));

  if (isLoading) return <p className="text-muted-foreground">Cargando…</p>;
  if (!items.length)
    return (
      <PanelEmpty
        title="Carrito"
        icon={ShoppingCart}
        message="Tu carrito está vacío."
        hint="Explora el catálogo y elige piezas hechas a mano."
        action={<Button asChild><Link to="/catalogo">Ir al catálogo</Link></Button>}
      />
    );

  const subtotal = items.reduce((s, i) => s + Number(i.product!.price) * i.quantity, 0);

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">Carrito</h1>
      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_320px]">
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {items.map((i) => {
            const p = i.product!;
            const unavailable = p.status !== "published" || p.stock <= 0;
            return (
              <li key={i.id} className="flex gap-4 p-4">
                <Link to="/producto/$id" params={{ id: p.id }} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {imgs.data?.[p.main_image_path] && <img src={imgs.data[p.main_image_path]} alt={p.name} className="h-full w-full object-cover"  loading="lazy" decoding="async" />}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link to="/producto/$id" params={{ id: p.id }} className="font-medium text-earth hover:text-primary">{p.name}</Link>
                    <Button variant="ghost" size="icon" aria-label="Eliminar" onClick={() => remove.mutate(i.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  {artisans.data?.get(p.artisan_id) && <p className="text-xs text-muted-foreground">Taller {artisans.data.get(p.artisan_id)}</p>}
                  <p className="text-sm text-muted-foreground">{formatPEN(Number(p.price))} c/u</p>
                  {unavailable && <p className="text-xs font-medium text-destructive">Ya no está disponible</p>}
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center rounded-full border border-border">
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Disminuir" disabled={i.quantity <= 1} onClick={() => setQty.mutate({ id: i.id, quantity: i.quantity - 1 })}><Minus className="h-3 w-3" /></Button>
                      <span className="w-8 text-center text-sm font-semibold">{i.quantity}</span>
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" aria-label="Aumentar" disabled={i.quantity >= p.stock} onClick={() => setQty.mutate({ id: i.id, quantity: i.quantity + 1 })}><Plus className="h-3 w-3" /></Button>
                    </div>
                    <p className="font-semibold text-earth">{formatPEN(Number(p.price) * i.quantity)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <aside className="h-fit rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 font-display text-xl font-semibold text-earth">Resumen</h2>
          <OrderTotals subtotal={subtotal} shipping={def ? (quote.data ? Number(quote.data.shipping) : null) : null} />
          <p className="mt-2 text-xs text-muted-foreground">
            {def ? "Envío estimado a tu dirección principal." : "El envío se calcula al elegir tu dirección."}
          </p>
          <Button asChild className="mt-5 w-full" size="lg"><Link to="/checkout">Continuar compra</Link></Button>
        </aside>
      </div>
    </div>
  );
}
