import { createFileRoute } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth-fields";
import { SignupForm } from "@/components/SignupForm";

export const Route = createFileRoute("/registro/comprador")({
  head: () => ({
    meta: [
      { title: "Registro de comprador — AYNI" },
      { name: "description", content: "Crea tu cuenta de comprador en AYNI Marketplace." },
      { property: "og:title", content: "Registro de comprador — AYNI" },
      { property: "og:description", content: "Crea tu cuenta de comprador en AYNI Marketplace." },
    ],
  }),
  component: () => (
    <AuthCard title="Cuenta de comprador" subtitle="Completa tus datos para empezar.">
      <SignupForm kind="buyer" />
    </AuthCard>
  ),
});
