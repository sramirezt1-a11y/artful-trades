import { createFileRoute } from "@tanstack/react-router";
import { CartView } from "@/components/CartView";

export const Route = createFileRoute("/mi-cuenta/carrito")({
  head: () => ({
    meta: [
      { title: "Carrito — AYNI" },
      { name: "description", content: "Las piezas que elegiste en AYNI." },
      { property: "og:title", content: "Carrito — AYNI" },
      { property: "og:description", content: "Las piezas que elegiste en AYNI." },
    ],
  }),
  component: CartView,
});
