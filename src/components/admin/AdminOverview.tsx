import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AdminListItem } from "@/lib/admin-dashboard";
import { adminTimeline, commercialTotals, orderStatusCounts, type AdminCommercialData } from "@/lib/admin-commerce";
import { adminMoney, AdminDataState, AdminSectionHeading, AdminStat } from "@/components/admin/AdminUi";

export function AdminOverview({ data, artisans, pending, error }: { data: AdminCommercialData | undefined; artisans: AdminListItem[]; pending: boolean; error: boolean }) {
  const totals = data ? commercialTotals(data.orders) : null;
  const statuses = data ? orderStatusCounts(data.orders) : null;
  const timeline = data ? adminTimeline(data.orders, data.buyers) : [];
  return (
    <section aria-labelledby="commercial-overview" className="mb-8">
      <AdminSectionHeading title="Resumen comercial" description="Indicadores calculados con registros reales. Todos los importes corresponden a compras simuladas." />
      <AdminDataState pending={pending} error={error}>
        {data && totals && statuses && <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <AdminStat label="Compradores registrados" value={data.buyers.length} />
            <AdminStat label="Artesanos activos" value={artisans.filter((artisan) => !artisan.hidden_at).length} />
            <AdminStat label="Productos publicados" value={data.products.filter((product) => product.status === "published").length} />
            <AdminStat label="Pedidos registrados" value={statuses.all} helper={`${statuses.pending} pendientes · ${statuses.cancelled} cancelados`} />
            <AdminStat label="Ventas simuladas de productos" value={adminMoney(totals.subtotal)} helper="Sin incluir envío" />
            <AdminStat label="Ticket promedio simulado" value={adminMoney(totals.averageTicket)} />
            <AdminStat label="Comisión AYNI proyectada" value={adminMoney(totals.commission)} helper="10% por línea de producto" />
            <AdminStat label="Pedidos entregados" value={statuses.delivered} helper={adminMoney(totals.deliveredSubtotal)} />
          </div>
          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            <article className="min-w-0 rounded-lg border border-admin-line bg-admin-surface p-4 sm:p-5">
              <h3 className="font-display text-xl font-semibold text-earth">Evolución de ventas simuladas</h3>
              <p className="mt-1 text-xs text-muted-foreground">Productos vendidos por fecha, sin envío.</p>
              <div className="mt-5 h-64 w-full" role="img" aria-label="Gráfico de ventas simuladas por fecha">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timeline} margin={{ top: 5, right: 8, left: -14, bottom: 0 }}>
                    <CartesianGrid stroke="var(--admin-line)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(value) => adminMoney(Number(value))} />
                    <Line type="monotone" dataKey="sales" name="Ventas" stroke="var(--primary)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </article>
            <article className="min-w-0 rounded-lg border border-admin-line bg-admin-surface p-4 sm:p-5">
              <h3 className="font-display text-xl font-semibold text-earth">Pedidos y nuevos compradores</h3>
              <p className="mt-1 text-xs text-muted-foreground">Actividad comercial y registros por fecha.</p>
              <div className="mt-5 h-64 w-full" role="img" aria-label="Gráfico de pedidos y registros por fecha">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeline} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="var(--admin-line)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Bar dataKey="orders" name="Pedidos" fill="var(--secondary)" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="registrations" name="Compradores" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>
        </>}
      </AdminDataState>
    </section>
  );
}
