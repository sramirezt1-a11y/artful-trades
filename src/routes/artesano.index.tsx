import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Clock, MapPin, PlayCircle } from "lucide-react";
import type { ReactNode } from "react";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { SocialLinks } from "@/components/ArtisanMedia";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/components/ProfileForm";
import { locationText, useMyOrderItems, useMyProducts, useMyWorkshop, verificationLabel } from "@/lib/artisan";
import { formatPEN, productState } from "@/lib/catalog";
import { periodRange, summarize } from "@/lib/sales";

export const Route = createFileRoute("/artesano/")({
  head: () => ({
    meta: [
      { title: "Resumen del taller — AYNI" },
      { name: "description", content: "Resumen de tu taller, productos, pedidos y ventas en AYNI." },
      { property: "og:title", content: "Resumen del taller — AYNI" },
      { property: "og:description", content: "Resumen de tu taller, productos, pedidos y ventas en AYNI." },
    ],
  }),
  component: Resumen,
});

function Block({ title, to, cta, children }: { title: string; to: string; cta: string; children: ReactNode }) {
  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-xl font-semibold text-earth">{title}</h2>
        <Link to={to} className="text-xs font-medium text-primary hover:underline">{cta} →</Link>
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function Stats({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {items.map((s) => (
        <div key={s.label} className="rounded-xl bg-muted/50 p-3" data-testid="stat">
          <p className="font-display text-2xl font-semibold text-earth">{s.value}</p>
          <p className="text-xs text-muted-foreground">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

function Resumen() {
  const { data: profile } = useProfile();
  const { data: workshop, isLoading } = useMyWorkshop();
  const { data: products = [] } = useMyProducts();
  const { data: orderLines = [] } = useMyOrderItems();

  if (isLoading || !profile) return <p className="text-muted-foreground">Cargando…</p>;

  const counts = { published: 0, draft: 0, soldout: 0 };
  products.forEach((p) => counts[productState(p.status, p.stock)]++);
  const orderStatus = new Map<string, string>();
  orderLines.forEach((l) => orderStatus.set(l.order_id, l.status));
  const oc = (st: string[]) => [...orderStatus.values()].filter((s) => st.includes(s)).length;
  const sales = summarize(
    orderLines.map((l) => ({ ...l, created_at: l.order_date, unit_price: Number(l.unit_price) })),
    periodRange("this_month"),
  );
  const verified = workshop?.verification_status === "verified";
  const loc = locationText(workshop);
  const hasPresence = workshop && (workshop.instagram_url || workshop.tiktok_url || workshop.facebook_url || workshop.video_url);

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-earth">¡Bienvenido, {profile.full_name.split(" ")[0]}!</h1>
      <p className="mt-2 text-muted-foreground">Este es el centro de gestión de tu taller en AYNI.</p>

      {/* A. Mi taller */}
      <section className="mt-6 flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <ArtisanAvatar path={profile.avatar_url} name={profile.full_name} className="h-20 w-20 text-2xl" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">{profile.full_name}</p>
          <h2 className="font-display text-2xl font-semibold text-earth">{workshop?.workshop_name}</h2>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{workshop?.bio}</p>
          <p className="mt-2 flex items-center gap-2 text-sm">
            <MapPin className="h-4 w-4 text-primary" />
            {loc ?? (
              <Link to="/artesano/taller" className="text-primary hover:underline">Agrega la ubicación del taller</Link>
            )}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-xs font-semibold ${verified ? "bg-secondary text-secondary-foreground" : "bg-primary/10 text-primary"}`}
        >
          {verified ? <BadgeCheck className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
          {verificationLabel[workshop?.verification_status ?? "pending"]}
        </span>
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Block title="Mis productos" to="/artesano/productos" cta="Ver productos">
          <Stats items={[
            { label: "Publicados", value: counts.published },
            { label: "Borradores", value: counts.draft },
            { label: "Agotados", value: counts.soldout },
          ]} />
        </Block>
        <Block title="Mis pedidos" to="/artesano/pedidos" cta="Ver pedidos">
          <Stats items={[
            { label: "Nuevos", value: oc(["pending", "confirmed"]) },
            { label: "En preparación", value: oc(["preparing"]) },
            { label: "Enviados", value: oc(["shipped"]) },
            { label: "Completados", value: oc(["completed"]) },
          ]} />
        </Block>
        <Block title="Mis ventas · este mes" to="/artesano/ventas" cta="Ver análisis">
          <Stats items={[
            { label: "Ventas", value: formatPEN(sales.revenue) },
            { label: "Pedidos", value: sales.orders },
            { label: "Productos vendidos", value: sales.units },
            { label: "Ticket promedio", value: formatPEN(sales.avgTicket) },
          ]} />
        </Block>
        <Block title="Mi historia" to="/artesano/taller" cta={workshop?.story ? "Editar" : "Contar mi historia"}>
          {workshop?.story ? (
            <p className="line-clamp-4 text-sm text-muted-foreground">{workshop.story}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Aún no has contado tu historia. A los compradores les encanta conocer quién crea cada pieza.</p>
          )}
        </Block>
        {hasPresence && (
          <Block title="Mi presencia" to="/artesano/taller" cta="Editar">
            <SocialLinks s={workshop} />
            {workshop.video_url && (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><PlayCircle className="h-4 w-4 text-primary" /> Video de presentación agregado</p>
            )}
          </Block>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild><Link to="/artesano/productos/nuevo">+ Agregar producto</Link></Button>
        <Button asChild variant="outline"><Link to="/artesano/taller">Editar perfil del taller</Link></Button>
        <Button asChild variant="outline"><Link to="/artesanos/$id" params={{ id: profile.id }}>Ver mi perfil público</Link></Button>
      </div>
    </div>
  );
}
