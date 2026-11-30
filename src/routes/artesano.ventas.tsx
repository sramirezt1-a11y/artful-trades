import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MapPin, Trophy, TrendingUp } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMyOrderItems } from "@/lib/artisan";
import { formatPEN } from "@/lib/catalog";
import { MoneyBreakdown } from "@/components/MoneyBreakdown";
import { orderStatusLabel } from "@/lib/artisan";
import { MONTHS, periodLabel, periodRange, summarize, type Period } from "@/lib/sales";

export const Route = createFileRoute("/artesano/ventas")({
  head: () => ({
    meta: [
      { title: "Mis ventas — AYNI" },
      { name: "description", content: "Ventas, pedidos y análisis de tu taller en AYNI." },
      { property: "og:title", content: "Mis ventas — AYNI" },
      { property: "og:description", content: "Ventas, pedidos y análisis de tu taller en AYNI." },
    ],
  }),
  component: Ventas,
});

function Ventas() {
  const { data = [], isLoading } = useMyOrderItems();
  const now = new Date();
  const [period, setPeriod] = useState<Period>("this_month");
  const [pick, setPick] = useState({ month: now.getMonth(), year: now.getFullYear() });
  const range = periodRange(period, now, pick);
  const lines = useMemo(() => data.map((d) => ({ ...d, created_at: d.order_date, unit_price: Number(d.unit_price) })), [data]);
  const s = summarize(lines, range);
  const all = summarize(lines);
  const orders = useMemo(() => {
    const g = new Map<string, typeof lines>();
    lines.forEach((l) => {
      if (l.status === "pending" || l.status === "cancelled") return;
      const d = new Date(l.created_at);
      if (d < range.start || d >= range.end) return;
      g.set(l.order_id, [...(g.get(l.order_id) ?? []), l]);
    });
    return [...g.entries()];
  }, [lines, range.start.getTime(), range.end.getTime()]);
  const years = [...new Set([now.getFullYear(), ...lines.map((l) => new Date(l.created_at).getFullYear())])].sort((a, b) => b - a);

  if (isLoading) return <p className="text-muted-foreground">Cargando…</p>;

  const cards = [
    { label: "Ingresos del periodo", value: formatPEN(s.revenue) },
    { label: "Pedidos", value: s.orders },
    { label: "Productos vendidos", value: s.units },
    { label: "Comisión AYNI (10%)", value: formatPEN(s.commission) },
    { label: "Tu ganancia", value: formatPEN(s.earnings) },
    { label: "Ticket promedio", value: formatPEN(s.avgTicket) },
    { label: "Total acumulado", value: formatPEN(all.revenue) },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-earth">Mis ventas</h1>
          <p className="mt-1 text-muted-foreground">Calculado con tus pedidos reales. Los cancelados no se cuentan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">Periodo</p>
            <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
              <SelectTrigger className="w-[180px]" aria-label="Periodo"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(periodLabel) as Period[]).map((p) => <SelectItem key={p} value={p}>{periodLabel[p]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {period === "month" && (
            <>
              <Select value={String(pick.month)} onValueChange={(v) => setPick({ ...pick, month: Number(v) })}>
                <SelectTrigger className="mt-5 w-[140px]" aria-label="Mes"><SelectValue /></SelectTrigger>
                <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i)}>{m}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={String(pick.year)} onValueChange={(v) => setPick({ ...pick, year: Number(v) })}>
                <SelectTrigger className="mt-5 w-[100px]" aria-label="Año"><SelectValue /></SelectTrigger>
                <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-border bg-card p-5">
            <p className="font-display text-2xl font-semibold text-earth">{c.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{c.label}</p>
          </div>
        ))}
      </div>

      {lines.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-card p-6 text-center text-muted-foreground">
          Todavía no tienes ventas. Cuando recibas pedidos, aquí verás tus gráficos y análisis.
        </p>
      )}

      {lines.length > 0 && (
        <>
          <section className="mt-6 rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-2xl font-semibold text-earth">Ventas por mes</h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={all.months}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={12} />
                  <Tooltip formatter={(v: number) => formatPEN(v)} />
                  <Bar dataKey="total" name="Ingresos" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <Insight icon={TrendingUp} title="Tu mes con más ventas" value={all.bestMonth ? `${all.bestMonth.longLabel} · ${formatPEN(all.bestMonth.total)}` : "—"} />
            <Insight icon={Trophy} title="Producto más vendido (periodo)" value={s.topProduct ? `${s.topProduct.name} · ${s.topProduct.units} u.` : "Sin ventas en el periodo"} />
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-secondary"><MapPin className="h-4 w-4" /> Ubicaciones de tus compradores</p>
              {s.locations.length ? (
                <ul className="mt-3 space-y-1 text-sm">
                  {s.locations.slice(0, 6).map((l) => (
                    <li key={l.name} className="flex justify-between gap-2"><span className="min-w-0 break-words">{l.name}</span><span className="shrink-0 text-muted-foreground">{l.count}</span></li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Sin datos en el periodo</p>
              )}
            </div>
          </div>

          <section className="mt-6">
            <h2 className="font-display text-2xl font-semibold text-earth">Detalle por venta</h2>
            <p className="mt-1 text-sm text-muted-foreground">La comisión de AYNI es 10% del valor de tus productos; el envío no genera comisión.</p>
            <div className="mt-4 space-y-3">
              {orders.length === 0 && <p className="text-sm text-muted-foreground">Sin ventas en el periodo.</p>}
              {orders.map(([id, ls]) => (
                <div key={id} className="rounded-2xl border border-border bg-card p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-display text-lg font-semibold text-earth">Pedido #{ls[0]!.order_number}</p>
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs text-accent-foreground">{orderStatusLabel[ls[0]!.status]}</span>
                  </div>
                  <p className="mt-1 text-sm">{ls.map((l) => `${l.product_name} ×${l.quantity}`).join(", ")}</p>
                  <MoneyBreakdown lines={ls} shipping={ls[0]!.shipping_cost} />
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Insight({ icon: Icon, title, value }: { icon: typeof Trophy; title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="flex items-center gap-2 text-sm font-semibold text-secondary"><Icon className="h-4 w-4" /> {title}</p>
      <p className="mt-2 font-display text-lg font-semibold text-earth">{value}</p>
    </div>
  );
}
