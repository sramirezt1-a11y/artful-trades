import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { homeForRoles, useAuth } from "@/hooks/useAuth";

export function SiteHeader() {
  const { user, roles, loading, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="font-display text-2xl font-semibold tracking-wide text-earth">
          AYNI
        </Link>
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost">
            <Link to="/catalogo">Catálogo</Link>
          </Button>
          {loading ? null : user ? (
            <>
              <Button asChild variant="ghost">
                <Link to={homeForRoles(roles)}>Mi panel</Link>
              </Button>
              <Button
                variant="outline"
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
              <Button asChild variant="ghost">
                <Link to="/login">Iniciar sesión</Link>
              </Button>
              <Button asChild>
                <Link to="/registro">Crear cuenta</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
