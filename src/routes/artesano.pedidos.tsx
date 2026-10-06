import { createFileRoute } from "@tanstack/react-router";
import { Receipt } from "lucide-react";
import { PanelEmpty } from "@/components/PanelEmpty";

export const Route = createFileRoute("/artesano/pedidos")({
  head: () => ({
    meta: [
      { title: "Pedidos del taller — AYNI" },
      { name: "description", content: "Pedidos recibidos por tu taller en AYNI." },
      { property: "og:title", content: "Pedidos del taller — AYNI" },
      { property: "og:description", content: "Pedidos recibidos por tu taller en AYNI." },
    ],
  }),
  component: () => (
    <PanelEmpty
      title="Mis pedidos"
      icon={Receipt}
      message="Aún no has recibido pedidos."
      hint="Cuando los compradores realicen pedidos de tus productos, aparecerán aquí."
    />
  ),
});
