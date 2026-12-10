import { Link, useNavigate } from "@tanstack/react-router";
import { Home, LogOut, Menu, Search, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useCart } from "@/lib/orders";
import { homeForRoles, useAuth } from "@/hooks/useAuth";
import { ArtisanOrdersBell, NotificationsBell } from "@/components/Follow";

export function SiteHeader() {
  const { user, roles, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const isBuyer = roles.includes("buyer");
  const { data: cart = [] } = useCart();
  const count = cart.reduce((n, i) => n + i.quantity, 0);
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    navigate({ to: "/login", replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-6xl items-center gap-2 px-4 lg:h-[84px] lg:gap-2.5">
        <Link to="/" className="shrink-0 font-display text-2xl font-semibold tracking-wide text-earth sm:text-3xl">
          AYNI
        </Link>
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 md:hidden [&_svg]:size-6" aria-label="Abrir menú de navegación">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[min(85vw,360px)] overflow-y-auto" aria-label="Menú de navegación móvil">
            <SheetHeader>
              <SheetTitle className="font-display text-3xl text-earth">AYNI</SheetTitle>
              <SheetDescription>Artesanía peruana, hecha con historia.</SheetDescription>
            </SheetHeader>
            <nav aria-label="Navegación móvil" className="mt-6 flex flex-col gap-2">
              <SheetClose asChild><Button asChild variant="ghost" className="h-12 justify-start text-base"><Link to="/catalogo">Catálogo</Link></Button></SheetClose>
              <SheetClose asChild><Button asChild variant="ghost" className="h-12 justify-start text-base"><Link to="/" hash="como-funciona">Cómo funciona</Link></Button></SheetClose>
              <SheetClose asChild><Button asChild variant="ghost" className="h-12 justify-start text-base"><Link to="/" hash="artesanos">Historias</Link></Button></SheetClose>
              <SheetClose asChild><Button asChild variant="ghost" className="h-12 justify-start text-base"><Link to="/" hash="sobre">Sobre nosotros</Link></Button></SheetClose>
              {!loading && (
                <div className="mt-3 flex flex-col gap-2 border-t border-border pt-4">
                  {user ? (
                    <>
                      <SheetClose asChild><Button asChild variant="ghost" className="h-12 justify-start text-base"><Link to={homeForRoles(roles)}>Mi panel</Link></Button></SheetClose>
                      {isBuyer && <SheetClose asChild><Button asChild variant="ghost" className="h-12 justify-start text-base"><Link to="/mi-cuenta/pedidos">Mis pedidos</Link></Button></SheetClose>}
                      {!isBuyer && roles.includes("artisan") && <SheetClose asChild><Button asChild variant="ghost" className="h-12 justify-start text-base"><Link to="/artesano/pedidos">Mis pedidos</Link></Button></SheetClose>}
                      <Button variant="ghost" className="h-12 justify-start gap-2 text-base" onClick={handleSignOut}><LogOut className="h-5 w-5" />Cerrar sesión</Button>
                    </>
                  ) : (
                    <>
                      <SheetClose asChild><Button asChild variant="ghost" className="h-12 justify-start text-base"><Link to="/login">Iniciar sesión</Link></Button></SheetClose>
                      <SheetClose asChild><Button asChild className="h-12 rounded-full text-base"><Link to="/registro">Crear cuenta</Link></Button></SheetClose>
                    </>
                  )}
                </div>
              )}
            </nav>
          </SheetContent>
        </Sheet>
        <nav className="hidden shrink-0 items-center gap-0 text-base lg:flex">
          <Button asChild variant="ghost" size="default" className="h-10 px-2.5 text-base"><Link to="/catalogo">Catálogo</Link></Button>
          <Button asChild variant="ghost" size="default" className="h-10 px-2.5 text-base"><Link to="/" hash="como-funciona">Cómo funciona</Link></Button>
          <Button asChild variant="ghost" size="default" className="h-10 px-2.5 text-base"><Link to="/" hash="artesanos">Historias</Link></Button>
          <Button asChild variant="ghost" size="default" className="h-10 px-2.5 text-base"><Link to="/" hash="sobre">Sobre nosotros</Link></Button>
        </nav>
        <form
          role="search"
          className="ml-auto hidden min-w-0 items-center xl:flex xl:flex-1 xl:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ to: "/catalogo", search: { q: q.trim() || undefined } });
          }}
        >
          <label className="relative w-full">
            <span className="sr-only">Buscar productos, artesanos o lugar</span>
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar piezas o talleres"
              className="h-11 w-full min-w-0 rounded-full border border-input bg-card pl-11 pr-4 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            />
          </label>
        </form>
        <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
          <Button asChild variant="ghost" size="icon" className="hidden h-11 w-11 [&_svg]:size-5 md:inline-flex xl:hidden" aria-label="Buscar en el catálogo">
            <Link to="/catalogo"><Search className="h-5 w-5" /></Link>
          </Button>
          <Button asChild variant="ghost" size="default" className="hidden h-10 px-3 text-base md:inline-flex lg:hidden"><Link to="/catalogo">Catálogo</Link></Button>
          {loading ? null : user ? (
            <>
              {isBuyer && <NotificationsBell />}
              {!isBuyer && roles.includes("artisan") && <ArtisanOrdersBell />}
              {isBuyer && (
                <Button asChild variant="ghost" size="icon" className="relative h-11 w-11 [&_svg]:size-6" aria-label={`Carrito, ${count} productos`}>
                  <Link to="/carrito">
                    <ShoppingCart className="h-6 w-6" />
                    {count > 0 && (
                      <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-sm font-semibold leading-none text-primary-foreground">{count}</span>
                    )}
                  </Link>
                </Button>
              )}
              <Button asChild variant="ghost" size="default" className="hidden h-11 gap-2 px-2.5 text-base md:inline-flex sm:px-3 [&_svg]:size-5" aria-label="Mi panel">
                <Link to={homeForRoles(roles)}>
                  <Home className="h-5 w-5 sm:hidden" />
                  <span className="hidden sm:inline">Mi panel</span>
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="hidden h-11 w-11 md:inline-flex [&_svg]:size-5"
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                onClick={handleSignOut}
              >
                <LogOut className="h-5 w-5" />
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="default" className="hidden h-11 px-3 text-base md:inline-flex"><Link to="/login">Iniciar sesión</Link></Button>
              <Button asChild size="default" className="hidden h-11 rounded-full px-4 text-base md:inline-flex"><Link to="/registro">Crear cuenta</Link></Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
