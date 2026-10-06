import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, LayoutDashboard, Package, PlusCircle, Receipt, Store, User } from "lucide-react";
import { PanelLayout } from "@/components/PanelLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";

export const Route = createFileRoute("/artesano")({
  ssr: false,
  component: () => (
    <ProtectedRoute role="artisan">
      <PanelLayout title="Panel del artesano" nav={nav} />
    </ProtectedRoute>
  ),
});

const nav = [
  { to: "/artesano", label: "Resumen", icon: LayoutDashboard, exact: true },
  { to: "/artesano/productos", label: "Mis productos", icon: Package, exact: true },
  { to: "/artesano/productos/nuevo", label: "Nuevo producto", icon: PlusCircle },
  { to: "/artesano/pedidos", label: "Mis pedidos", icon: Receipt },
  { to: "/artesano/ventas", label: "Mis ventas", icon: BarChart3 },
  { to: "/artesano/taller", label: "Perfil del taller", icon: Store },
  { to: "/artesano/cuenta", label: "Mi cuenta", icon: User },
] as const;
