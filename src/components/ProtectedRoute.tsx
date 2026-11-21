import { Navigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { homeForRoles, useAuth, type AppRole } from "@/hooks/useAuth";
import { canAccessPanel } from "@/lib/panel-access";

export function ProtectedRoute({ role, children }: { role: AppRole; children: ReactNode }) {
  const { user, roles, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">
        Cargando…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!canAccessPanel(roles, role)) {
    return <Navigate to={homeForRoles(roles)} replace />;
  }
  return <>{children}</>;
}
