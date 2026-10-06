import { createFileRoute } from "@tanstack/react-router";
import { ProfileForm } from "@/components/ProfileForm";

export const Route = createFileRoute("/artesano/cuenta")({
  head: () => ({
    meta: [
      { title: "Mi cuenta de artesano — AYNI" },
      { name: "description", content: "Tus datos personales como artesano en AYNI." },
      { property: "og:title", content: "Mi cuenta de artesano — AYNI" },
      { property: "og:description", content: "Tus datos personales como artesano en AYNI." },
    ],
  }),
  component: () => <ProfileForm roleLabel="Artesano" />,
});
