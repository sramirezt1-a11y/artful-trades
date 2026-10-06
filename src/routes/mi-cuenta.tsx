import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { MapPin, Package, ShoppingCart, User } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";

export const Route = createFileRoute("/mi-cuenta")({
  ssr: false,
  component: () => (
    <ProtectedRoute role="buyer">
      <BuyerLayout />
    </ProtectedRoute>
  ),
});

const nav = [
  { to: "/mi-cuenta", label: "Mi cuenta", icon: User, exact: true },
  { to: "/mi-cuenta/direcciones", label: "Mis direcciones", icon: MapPin, exact: false },
  { to: "/mi-cuenta/pedidos", label: "Mis pedidos", icon: Package, exact: false },
  { to: "/mi-cuenta/carrito", label: "Carrito", icon: ShoppingCart, exact: false },
] as const;

function BuyerLayout() {
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[240px_1fr]">
      <aside className="md:sticky md:top-6 md:self-start">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-[0.2em] text-secondary">Mi cuenta</p>
        <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-2 md:flex-col">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.exact }}
              className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" }}
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </Link>
          ))}
        </nav>
      </aside>
      <section className="min-w-0">
        <Outlet />
      </section>
    </div>
  );
}
