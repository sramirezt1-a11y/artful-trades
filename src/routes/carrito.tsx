import { createFileRoute } from "@tanstack/react-router";
import { CartView } from "@/components/CartView";
import { ProtectedRoute } from "@/components/ProtectedRoute";

export const Route = createFileRoute("/carrito")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Tu carrito — AYNI" },
      { name: "description", content: "Revisa tus piezas, el envío y el total antes de comprar en AYNI." },
      { property: "og:title", content: "Tu carrito — AYNI" },
      { property: "og:description", content: "Revisa tus piezas, el envío y el total antes de comprar en AYNI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <ProtectedRoute role="buyer">
      <main className="mx-auto max-w-6xl px-4 py-10"><CartView /></main>
    </ProtectedRoute>
  ),
});
