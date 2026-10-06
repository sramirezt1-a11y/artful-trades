import { createFileRoute } from "@tanstack/react-router";
import { MapPin, Package, ShoppingCart, User } from "lucide-react";
import { PanelLayout } from "@/components/PanelLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";

export const Route = createFileRoute("/mi-cuenta")({
  ssr: false,
  component: () => (
    <ProtectedRoute role="buyer">
      <PanelLayout title="Mi cuenta" nav={nav} />
    </ProtectedRoute>
  ),
});

const nav = [
  { to: "/mi-cuenta", label: "Mi cuenta", icon: User, exact: true },
  { to: "/mi-cuenta/direcciones", label: "Mis direcciones", icon: MapPin },
  { to: "/mi-cuenta/pedidos", label: "Mis pedidos", icon: Package },
  { to: "/mi-cuenta/carrito", label: "Carrito", icon: ShoppingCart },
] as const;
