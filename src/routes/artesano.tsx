import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/artesano")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Panel del artesano — AYNI" },
      { name: "description", content: "Datos de tu taller y estado de verificación en AYNI." },
      { property: "og:title", content: "Panel del artesano — AYNI" },
      { property: "og:description", content: "Datos de tu taller y estado de verificación en AYNI." },
    ],
  }),
  component: () => (
    <ProtectedRoute role="artisan">
      <PanelArtesano />
    </ProtectedRoute>
  ),
});

const statusLabel: Record<string, string> = {
  pending: "Pendiente de verificación",
  verified: "Verificado",
  rejected: "Rechazado",
};

function PanelArtesano() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["artisan-panel", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [p, w] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user!.id).single(),
        supabase.from("artisan_workshops").select("*").eq("user_id", user!.id).maybeSingle(),
      ]);
      if (p.error) throw p.error;
      return { profile: p.data, workshop: w.data };
    },
  });

  if (isLoading || !data) return <p className="p-12 text-center text-muted-foreground">Cargando…</p>;
  const { profile, workshop } = data;

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-secondary">Panel del artesano</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-earth">
        ¡Bienvenido, {profile.full_name.split(" ")[0]}!
      </h1>
      <p className="mt-2 text-muted-foreground">Gracias por sumar tu oficio a la comunidad AYNI.</p>

      {workshop?.verification_status === "pending" && (
        <div className="mt-8 flex gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-5">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <p className="font-semibold text-earth">Tu taller está en revisión</p>
            <p className="text-sm text-muted-foreground">
              Nuestro equipo verificará tu información. Te avisaremos cuando tu taller sea aprobado.
            </p>
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-2xl font-semibold text-earth">Mi taller</h2>
          {workshop ? (
            <dl className="mt-4 space-y-4">
              <Item label="Nombre del taller" value={workshop.workshop_name} />
              <Item label="Descripción" value={workshop.bio} />
              <Item
                label="Estado"
                value={statusLabel[workshop.verification_status] ?? workshop.verification_status}
              />
            </dl>
          ) : (
            <p className="mt-4 text-muted-foreground">No se encontró información del taller.</p>
          )}
        </section>
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-2xl font-semibold text-earth">Datos de contacto</h2>
          <dl className="mt-4 space-y-4">
            <Item label="Nombre" value={profile.full_name} />
            <Item label="Correo" value={profile.email} />
            <Item label="Teléfono" value={profile.phone} />
          </dl>
        </section>
      </div>
    </main>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 whitespace-pre-line font-medium">{value}</dd>
    </div>
  );
}
