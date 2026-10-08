import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Clock, MapPin } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/components/ProfileForm";
import { locationText, orderStatusLabel, useMyOrderItems, useMyProducts, useMyWorkshop, verificationLabel } from "@/lib/artisan";
import { formatPEN, productState } from "@/lib/catalog";
import { periodRange, summarize } from "@/lib/sales";

export const Route = createFileRoute("/artesano/")({
  head: () => ({
    meta: [
      { title: "Resumen del taller — AYNI" },
      { name: "description", content: "Vista general de tu taller, pedidos recientes y ventas en AYNI." },
      { property: "og:title", content: "Resumen del taller — AYNI" },
      { property: "og:description", content: "Vista general de tu taller, pedidos recientes y ventas en AYNI." },
    ],
  }),
  component: Resumen,
});

const fmtDate = (d: string) => new Date(d).toLocaleDateString("es-PE", { day: "2-digit", month: "short" });

function SectionHead({ title, to, cta }: { title: string; to: string; cta: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="font-display text-xl font-semibold text-earth">{title}</h2>
      <Link to={to} className="shrink-0 text-xs font-medium text-primary hover:underline">{cta}</Link>
    </div>
  );
}

function Resumen() {
  const { data: profile } = useProfile();
  const { data: workshop, isLoading } = useMyWorkshop();
  const { data: products = [] } = useMyProducts();
  const { data: orderLines = [] } = useMyOrderItems();

  if (isLoading || !profile) return <p className="text-muted-foreground">Cargando…</p>;

  const published = products.filter((p) => productState(p.status, p.stock) === "published").length;
  const statusByOrder = new Map<string, string>();
  orderLines.forEach((l) => statusByOrder.set(l.order_id, l.status));
  const pending = [...statusByOrder.values()].filter((s) => s === "pending").length;
  const lines = orderLines.map((l) => ({ ...l, created_at: l.order_date, unit_price: Number(l.unit_price) }));
  const month = summarize(lines, periodRange("this_month"));
  const all = summarize(lines);
  const recent = orderLines.slice(0, 4);
  const verified = workshop?.verification_status === "verified";
  const loc = locationText(workshop);

  const kpis = [
    { label: "Productos publicados", value: published },
    { label: "Pedidos pendientes", value: pending },
    { label: "Ventas del mes", value: formatPEN(month.revenue) },
    { label: "Productos vendidos", value: month.units },
    { label: "Comisión AYNI (10%) del mes", value: formatPEN(month.commission) },
    { label: "Ganancia del artesano (mes)", value: formatPEN(month.earnings) },
  ];

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-4xl font-semibold text-earth">¡Bienvenido, {profile.full_name.split(" ")[0]}!</h1>
        <p className="mt-2 text-muted-foreground">Este es el centro de gestión de tu taller en AYNI.</p>

        <div className="mt-6 flex items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <ArtisanAvatar path={profile.avatar_url} name={profile.full_name} className="h-14 w-14 text-lg sm:h-16 sm:w-16" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-semibold text-earth">{workshop?.workshop_name}</p>
            <p className="truncate text-sm text-muted-foreground">{profile.full_name}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{loc ?? "Ubicación sin registrar"}</span>
            </p>
          </div>
          <span
            className={`hidden shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold sm:inline-flex ${verified ? "bg-secondary text-secondary-foreground" : "bg-primary/10 text-primary"}`}
          >
            {verified ? <BadgeCheck className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
            {verificationLabel[workshop?.verification_status ?? "pending"]}
          </span>
        </div>
        <p className={`mt-2 flex items-center gap-1.5 text-xs font-semibold sm:hidden ${verified ? "text-secondary" : "text-primary"}`}>
          {verified ? <BadgeCheck className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
          {verificationLabel[workshop?.verification_status ?? "pending"]}
        </p>
      </header>

      <div className="grid grid-cols-2 divide-border overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-4 lg:divide-x">
        {kpis.map((k, i) => (
          <div key={k.label} className={`px-5 py-4 ${i < kpis.length - 2 ? "border-b border-border" : ""} ${i < 4 && kpis.length > 4 ? "lg:border-b" : "lg:border-b-0"} ${i % 2 === 0 ? "border-r border-border lg:border-r-0" : ""}`} data-testid="stat">
            <p className="truncate font-display text-2xl font-semibold text-earth">{k.value}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{k.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <section>
          <SectionHead title="Actividad reciente" to="/artesano/pedidos" cta="Ver todos →" />
          {recent.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
              Todavía no tienes pedidos.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
              {recent.map((l) => (
                <li key={l.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium text-earth">{l.product_name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{fmtDate(l.order_date)}</span>
                  <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs text-accent-foreground">{orderStatusLabel[l.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <SectionHead title="Ventas" to="/artesano/ventas" cta="Ver análisis →" />
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Este mes</p>
                <p className="font-display text-lg font-semibold text-earth">{formatPEN(month.revenue)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Comisión AYNI (10%)</p>
                <p className="font-display text-lg font-semibold text-earth">{formatPEN(month.commission)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Tu ganancia</p>
                <p className="font-display text-lg font-semibold text-earth">{formatPEN(month.earnings)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Mes con más ventas</p>
                <p className="font-display text-lg font-semibold text-earth">{all.bestMonth?.longLabel ?? "—"}</p>
              </div>
            </div>
            <div className="mt-4 h-28">
              {all.months.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={all.months.slice(-6)}>
                    <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(v: number) => formatPEN(v)} />
                    <Bar dataKey="total" name="Ventas" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="flex h-full items-center justify-center text-xs text-muted-foreground">El gráfico aparecerá con tus primeras ventas.</p>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-2xl bg-accent/50 p-6">
        <h2 className="font-display text-xl font-semibold text-earth">Mi historia</h2>
        {workshop?.story ? (
          <>
            <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-muted-foreground">{workshop.story}</p>
            <Link to="/artesano/taller" className="mt-3 inline-block text-xs font-medium text-primary hover:underline">Editar historia →</Link>
          </>
        ) : (
          <>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Cuéntales a tus compradores quién eres y qué hay detrás de tus productos.</p>
            <Link to="/artesano/taller" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">Contar mi historia →</Link>
          </>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        <Button asChild><Link to="/artesano/productos/nuevo">+ Agregar producto</Link></Button>
        <Button asChild variant="outline"><Link to="/artesano/taller">Editar perfil</Link></Button>
      </div>
    </div>
  );
}
