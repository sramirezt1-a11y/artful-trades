import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/components/ProfileForm";
import { locationText, useMyProducts, useMyWorkshop, verificationLabel } from "@/lib/artisan";
import { productState } from "@/lib/catalog";

export const Route = createFileRoute("/artesano/")({
  head: () => ({
    meta: [
      { title: "Resumen del taller — AYNI" },
      { name: "description", content: "Resumen de tu taller, productos y pedidos en AYNI." },
      { property: "og:title", content: "Resumen del taller — AYNI" },
      { property: "og:description", content: "Resumen de tu taller, productos y pedidos en AYNI." },
    ],
  }),
  component: Resumen,
});

function Resumen() {
  const { data: profile } = useProfile();
  const { data: workshop, isLoading } = useMyWorkshop();
  const { data: products = [] } = useMyProducts();

  if (isLoading || !profile) return <p className="text-muted-foreground">Cargando…</p>;

  const counts = { published: 0, draft: 0, soldout: 0 };
  products.forEach((p) => counts[productState(p.status, p.stock)]++);
  const verified = workshop?.verification_status === "verified";
  const loc = locationText(workshop);

  const stats = [
    { label: "Productos publicados", value: counts.published, tone: "text-secondary" },
    { label: "Productos en borrador", value: counts.draft, tone: "text-muted-foreground" },
    { label: "Productos agotados", value: counts.soldout, tone: "text-primary" },
    { label: "Pedidos recibidos", value: 0, tone: "text-earth" },
    { label: "Pedidos pendientes", value: 0, tone: "text-earth" },
    { label: "Pedidos completados", value: 0, tone: "text-earth" },
  ];

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">¡Bienvenido, {profile.full_name.split(" ")[0]}!</h1>
      <p className="mt-2 text-muted-foreground">Este es el centro de gestión de tu taller en AYNI.</p>

      <div
        className={`mt-6 flex gap-3 rounded-2xl border p-5 ${verified ? "border-secondary/40 bg-secondary/10" : "border-primary/30 bg-primary/10"}`}
      >
        {verified ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
        ) : (
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        )}
        <div>
          <p className="font-semibold text-earth">
            {verificationLabel[workshop?.verification_status ?? "pending"] ?? workshop?.verification_status}
          </p>
          <p className="text-sm text-muted-foreground">
            {verified
              ? "Tu taller está verificado por AYNI."
              : "Nuestro equipo revisará tu taller. Mientras tanto puedes preparar tus productos."}
          </p>
        </div>
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-2xl font-semibold text-earth">{workshop?.workshop_name}</h2>
        <p className="mt-2 whitespace-pre-line text-muted-foreground">{workshop?.bio}</p>
        <p className="mt-4 flex items-center gap-2 text-sm">
          <MapPin className="h-4 w-4 text-primary" />
          {loc ?? (
            <span className="text-muted-foreground">
              Aún no registras la ubicación del taller.{" "}
              <Link to="/artesano/taller" className="font-medium text-primary hover:underline">
                Agrégala aquí
              </Link>
            </span>
          )}
        </p>
      </section>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-card p-5" data-testid="stat">
            <p className={`font-display text-4xl font-semibold ${s.tone}`}>{s.value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Los pedidos se activarán cuando habilitemos las compras.</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/artesano/productos/nuevo">+ Agregar producto</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/artesano/productos">Ver mis productos</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/artesano/pedidos">Ver pedidos</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/artesano/taller">Editar perfil del taller</Link>
        </Button>
      </div>
    </div>
  );
}
