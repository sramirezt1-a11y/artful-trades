import { createFileRoute } from "@tanstack/react-router";
import { CartView } from "@/components/CartView";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { SiteHeader } from "@/components/SiteHeader";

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
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-4 py-10"><CartView /></main>
      </div>
    </ProtectedRoute>
  ),
});
