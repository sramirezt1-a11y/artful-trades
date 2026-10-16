import { Link, useNavigate } from "@tanstack/react-router";
import { Search, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/orders";
import { homeForRoles, useAuth } from "@/hooks/useAuth";
import { NotificationsBell } from "@/components/Follow";

export function SiteHeader() {
  const { user, roles, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const isBuyer = roles.includes("buyer");
  const { data: cart = [] } = useCart();
  const count = cart.reduce((n, i) => n + i.quantity, 0);
  const [q, setQ] = useState("");

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link to="/" className="font-display text-2xl font-semibold tracking-wide text-earth">
          AYNI
        </Link>
        <nav className="hidden items-center gap-1 text-sm lg:flex">
          <Button asChild variant="ghost" size="sm"><Link to="/catalogo">Catálogo</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/" hash="como-funciona">Cómo funciona</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/" hash="artesanos">Historias</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/" hash="sobre">Sobre nosotros</Link></Button>
        </nav>
        <form
          role="search"
          className="ml-auto hidden items-center md:flex"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ to: "/catalogo", search: { q: q.trim() || undefined } });
          }}
        >
          <label className="relative">
            <span className="sr-only">Buscar productos, artesanos o lugar</span>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar piezas, talleres, lugares"
              className="h-9 w-56 rounded-full border border-input bg-card pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring xl:w-64"
            />
          </label>
        </form>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <Button asChild variant="ghost" size="icon" className="md:hidden" aria-label="Buscar en el catálogo">
            <Link to="/catalogo"><Search className="h-5 w-5" /></Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="lg:hidden"><Link to="/catalogo">Catálogo</Link></Button>
          {loading ? null : user ? (
            <>
              {isBuyer && <NotificationsBell />}
              {isBuyer && (
                <Button asChild variant="ghost" size="sm" className="relative" aria-label={`Carrito, ${count} productos`}>
                  <Link to="/carrito">
                    <ShoppingCart className="h-5 w-5" />
                    {count > 0 && (
                      <span className="rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold leading-none text-primary-foreground">{count}</span>
                    )}
                  </Link>
                </Button>
              )}
              <Button asChild variant="ghost" size="sm"><Link to={homeForRoles(roles)}>Mi panel</Link></Button>
              <Button
                variant="outline"
                size="sm"
                className="hidden rounded-full sm:inline-flex"
                onClick={async () => {
                  await signOut();
                  navigate({ to: "/login", replace: true });
                }}
              >
                Cerrar sesión
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="icon" aria-label="Carrito">
                <Link to="/login"><ShoppingCart className="h-5 w-5" /></Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link to="/login">Iniciar sesión</Link></Button>
              <Button asChild size="sm" className="rounded-full"><Link to="/registro">Crear cuenta</Link></Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
