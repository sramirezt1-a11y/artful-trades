import { Navigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { homeForRoles, useAuth, type AppRole } from "@/hooks/useAuth";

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
  if (!roles.includes(role) && !roles.includes("admin")) {
    return <Navigate to={homeForRoles(roles)} replace />;
  }
  return <>{children}</>;
}
