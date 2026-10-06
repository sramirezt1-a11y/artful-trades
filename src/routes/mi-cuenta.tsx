import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/mi-cuenta")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Mi cuenta — AYNI" },
      { name: "description", content: "Tus datos personales en AYNI Marketplace." },
      { property: "og:title", content: "Mi cuenta — AYNI" },
      { property: "og:description", content: "Tus datos personales en AYNI Marketplace." },
    ],
  }),
  component: () => (
    <ProtectedRoute role="buyer">
      <MiCuenta />
    </ProtectedRoute>
  ),
});

const roleLabel = { buyer: "Comprador", artisan: "Artesano", admin: "Administrador" } as const;

function MiCuenta() {
  const { user, roles } = useAuth();
  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).single();
      if (error) throw error;
      return data;
    },
  });

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-4xl font-semibold text-earth">Mi cuenta</h1>
      <div className="mt-8 rounded-2xl border border-border bg-card p-8">
        {isLoading || !profile ? (
          <p className="text-muted-foreground">Cargando…</p>
        ) : (
          <dl className="grid gap-5 sm:grid-cols-2">
            <Item label="Nombre" value={profile.full_name} />
            <Item label="Correo" value={profile.email} />
            <Item label="Teléfono" value={profile.phone} />
            <Item label="Rol" value={roles.map((r) => roleLabel[r]).join(", ")} />
          </dl>
        )}
      </div>
    </main>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}
