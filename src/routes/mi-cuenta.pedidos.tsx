import { createFileRoute } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { PanelEmpty } from "@/components/PanelEmpty";

export const Route = createFileRoute("/mi-cuenta/pedidos")({
  head: () => ({
    meta: [
      { title: "Mis pedidos — AYNI" },
      { name: "description", content: "Historial de tus pedidos en AYNI." },
      { property: "og:title", content: "Mis pedidos — AYNI" },
      { property: "og:description", content: "Historial de tus pedidos en AYNI." },
    ],
  }),
  component: () => (
    <PanelEmpty
      title="Mis pedidos"
      icon={Package}
      message="Aún no tienes pedidos."
      hint="Cuando realices una compra, aquí podrás seguir su estado."
    />
  ),
});
