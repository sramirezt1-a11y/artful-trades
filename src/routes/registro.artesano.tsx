import { createFileRoute } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth-fields";
import { SignupForm } from "@/components/SignupForm";

export const Route = createFileRoute("/registro/artesano")({
  head: () => ({
    meta: [
      { title: "Registro de artesano — AYNI" },
      { name: "description", content: "Registra tu taller artesanal en AYNI Marketplace." },
      { property: "og:title", content: "Registro de artesano — AYNI" },
      { property: "og:description", content: "Registra tu taller artesanal en AYNI Marketplace." },
    ],
  }),
  component: () => (
    <AuthCard title="Cuenta de artesano" subtitle="Cuéntanos sobre ti y tu taller.">
      <SignupForm kind="artisan" />
    </AuthCard>
  ),
});
