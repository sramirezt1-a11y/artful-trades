import { createFileRoute } from "@tanstack/react-router";
import { ProfileForm } from "@/components/ProfileForm";

export const Route = createFileRoute("/mi-cuenta/")({
  head: () => ({
    meta: [
      { title: "Mi cuenta — AYNI" },
      { name: "description", content: "Revisa y actualiza tus datos personales en AYNI." },
      { property: "og:title", content: "Mi cuenta — AYNI" },
      { property: "og:description", content: "Revisa y actualiza tus datos personales en AYNI." },
    ],
  }),
  component: () => <ProfileForm roleLabel="Comprador" />,
});
