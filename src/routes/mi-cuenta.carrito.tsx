import { createFileRoute } from "@tanstack/react-router";
import { ShoppingCart } from "lucide-react";
import { PanelEmpty } from "@/components/PanelEmpty";

export const Route = createFileRoute("/mi-cuenta/carrito")({
  head: () => ({
    meta: [
      { title: "Carrito — AYNI" },
      { name: "description", content: "Las piezas que elegiste en AYNI." },
      { property: "og:title", content: "Carrito — AYNI" },
      { property: "og:description", content: "Las piezas que elegiste en AYNI." },
    ],
  }),
  component: () => (
    <PanelEmpty
      title="Carrito"
      icon={ShoppingCart}
      message="Tu carrito está vacío."
      hint="Pronto podrás agregar piezas artesanales desde el catálogo."
    />
  ),
});
