import { Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useCart, useCartActions } from "@/lib/orders";

/**
 * Botón «Añadir al carrito» para tarjetas del catálogo.
 * Si el producto ya está en el carrito, se convierte en un selector − / +.
 * Respeta el stock y se sincroniza con el carrito y su contador.
 */
export function CatalogCartButton({ productId, stock }: { productId: string; stock: number }) {
  const { user, roles, loading } = useAuth();
  const isBuyer = roles.includes("buyer");
  const { data: cart = [] } = useCart();
  const { add, setQty, remove } = useCartActions();

  if (stock <= 0) return null;

  if (loading) return null;

  if (!user || !isBuyer) {
    return (
      <Button asChild size="sm" className="mt-3 w-full rounded-full">
        <Link to="/login">
          <ShoppingCart className="mr-1.5 h-4 w-4" />
          Añadir al carrito
        </Link>
      </Button>
    );
  }

  const item = cart.find((c) => c.product?.id === productId);
  const busy = add.isPending || setQty.isPending || remove.isPending;

  if (!item) {
    return (
      <Button
        size="sm"
        className="mt-3 w-full rounded-full"
        disabled={busy}
        onClick={(e) => {
          e.preventDefault();
          add.mutate({ productId, quantity: 1 });
        }}
      >
        <ShoppingCart className="mr-1.5 h-4 w-4" />
        Añadir al carrito
      </Button>
    );
  }

  const atMax = item.quantity >= stock;

  return (
    <div className="mt-3 flex items-center justify-between rounded-full border border-border bg-card">
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-full"
        aria-label="Quitar una unidad"
        disabled={busy}
        onClick={(e) => {
          e.preventDefault();
          if (item.quantity <= 1) remove.mutate(item.id);
          else setQty.mutate({ id: item.id, quantity: item.quantity - 1 });
        }}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span className="text-sm font-semibold tabular-nums" aria-live="polite">
        {item.quantity}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-full"
        aria-label="Agregar una unidad"
        disabled={busy || atMax}
        title={atMax ? "Stock máximo disponible" : undefined}
        onClick={(e) => {
          e.preventDefault();
          if (!atMax) setQty.mutate({ id: item.id, quantity: item.quantity + 1 });
        }}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}
