import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileSpreadsheet, Mail, Store } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AdminListItem } from "@/lib/admin-dashboard";
import { adminTimeline, commercialTotals, emptyAdminReportFilters, filterAdminOrders, productCommercialRows, salesByArtisan, type AdminCommercialData, type AdminReportFilters } from "@/lib/admin-commerce";
import { downloadAdminCsv, downloadAdminExcel } from "@/lib/admin-export";
import { orderStatusLabel } from "@/lib/orders";
import { verificationLabels } from "@/lib/verification";
import { adminDateTime, adminMoney, adminTd, adminTh, AdminDataState, AdminSectionHeading, AdminStat, AdminTable } from "@/components/admin/AdminUi";
import { ReportFilters } from "@/components/admin/AdminManagement";

const REPORT_RECIPIENT = "ayniartesaniasperuanas@gmail.com";

export function AdminCommissions({ data, artisans, pending, error }: { data: AdminCommercialData | undefined; artisans: AdminListItem[]; pending: boolean; error: boolean }) {
  const [filters, setFilters] = useState<AdminReportFilters>(emptyAdminReportFilters);
  const orders = filterAdminOrders(data?.orders ?? [], filters);
  const totals = commercialTotals(orders, filters.artisanId);
  const rows = salesByArtisan(orders).filter((row) => filters.artisanId === "all" || row.artisanId === filters.artisanId);
  const names = new Map(artisans.map((artisan) => [artisan.user_id, artisan.workshop_name]));
  return <section>
    <AdminSectionHeading title="Comisiones AYNI" description="10% sobre cada línea de producto y 90% para el taller antes de sus costos. El envío nunca genera comisión y los cancelados se excluyen." />
    <ReportFilters artisans={artisans} filters={filters} onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))} />
    <AdminDataState pending={pending} error={error}>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><AdminStat label="Ventas proyectadas simuladas" value={adminMoney(totals.subtotal)} helper="Pedidos pagados no cancelados" /><AdminStat label="Comisión proyectada" value={adminMoney(totals.commission)} helper="10% por línea" /><AdminStat label="Comisión de pedidos entregados" value={adminMoney(totals.deliveredCommission)} helper={adminMoney(totals.deliveredSubtotal) + " en productos"} /><AdminStat label="Ingreso de talleres" value={adminMoney(totals.earnings)} helper="Antes de sus costos" /></div>
      <AdminTable label="Comisiones por artesano"><thead><tr><th className={adminTh}>Taller</th><th className={adminTh}>Base proyectada</th><th className={adminTh}>Comisión 10%</th><th className={adminTh}>Ingreso 90%</th><th className={adminTh}>Base entregada</th><th className={adminTh}>Comisión entregada</th></tr></thead><tbody>{rows.map((row) => <tr key={row.artisanId}><td className={`${adminTd} font-semibold text-earth`}>{names.get(row.artisanId) ?? "Taller no disponible"}</td><td className={adminTd}>{adminMoney(row.subtotal)}</td><td className={adminTd}>{adminMoney(row.commission)}</td><td className={adminTd}>{adminMoney(row.earnings)}</td><td className={adminTd}>{adminMoney(row.deliveredSubtotal)}</td><td className={adminTd}>{adminMoney(row.deliveredCommission)}</td></tr>)}</tbody></AdminTable>
      {rows.length > 0 && <div className="mt-6 h-72 rounded-lg border border-admin-line bg-admin-surface p-4" role="img" aria-label="Comparación de comisiones proyectadas y entregadas por taller"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows.map((row) => ({ ...row, name: names.get(row.artisanId) ?? "Taller" }))} margin={{ top: 20, right: 10, left: 0, bottom: 30 }}><CartesianGrid stroke="var(--admin-line)" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-15} textAnchor="end" /><YAxis tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => adminMoney(Number(value))} /><Bar dataKey="commission" name="Proyectada" fill="var(--primary)" /><Bar dataKey="deliveredCommission" name="Entregada" fill="var(--secondary)" /></BarChart></ResponsiveContainer></div>}
    </AdminDataState>
  </section>;
}

export function AdminReports({ data, artisans, pending, error }: { data: AdminCommercialData | undefined; artisans: AdminListItem[]; pending: boolean; error: boolean }) {
  const [filters, setFilters] = useState<AdminReportFilters>(emptyAdminReportFilters);
  const input = data ? { data, artisans, filters } : null;
  const excel = useMutation({ mutationFn: async () => { if (!input) throw new Error("Datos no disponibles"); await downloadAdminExcel(input); }, onSuccess: () => toast.success("Excel descargado con ocho hojas"), onError: (failure) => toast.error(failure.message) });
  const csv = useMutation({ mutationFn: async () => { if (!input) throw new Error("Datos no disponibles"); downloadAdminCsv(input); }, onSuccess: () => toast.success("CSV descargado para Google Sheets"), onError: (failure) => toast.error(failure.message) });
  const orders = filterAdminOrders(data?.orders ?? [], filters);
  const totals = commercialTotals(orders, filters.artisanId);
  const timeline = data ? adminTimeline(orders, data.buyers) : [];
  return <section>
    <AdminSectionHeading title="Reportes y métricas" description="Selecciona un rango, taller y estado. Las descargas utilizan exactamente el alcance mostrado." />
    <ReportFilters artisans={artisans} filters={filters} onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))} />
    <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><AdminStat label="Pedidos seleccionados" value={orders.length} /><AdminStat label="Ventas simuladas" value={adminMoney(totals.subtotal)} /><AdminStat label="Unidades vendidas" value={totals.units} /><AdminStat label="Comisión simulada" value={adminMoney(totals.commission)} /></div>
    <AdminDataState pending={pending} error={error}>
      <div className="grid gap-4 lg:grid-cols-3">
        <article className="rounded-lg border border-admin-line bg-admin-surface p-5"><FileSpreadsheet className="size-6 text-secondary" /><h3 className="mt-4 font-display text-xl font-semibold text-earth">Descargar Excel</h3><p className="mt-2 text-sm text-muted-foreground">Ocho hojas: resumen, artesanos, compradores, pedidos, ventas, inventario, comisiones y métricas.</p><Button className="mt-5 w-full" disabled={!input || excel.isPending} onClick={() => excel.mutate()}><Download />{excel.isPending ? "Generando…" : "Descargar Excel"}</Button></article>
        <article className="rounded-lg border border-admin-line bg-admin-surface p-5"><Download className="size-6 text-primary" /><h3 className="mt-4 font-display text-xl font-semibold text-earth">Descargar CSV</h3><p className="mt-2 text-sm text-muted-foreground">Pedidos del alcance seleccionado, separados por taller para no duplicar importes. Compatible con Google Sheets.</p><Button variant="outline" className="mt-5 w-full border-admin-line" disabled={!input || csv.isPending} onClick={() => csv.mutate()}><Download />{csv.isPending ? "Generando…" : "Descargar CSV"}</Button></article>
        <article className="rounded-lg border border-admin-line bg-admin-surface p-5"><Mail className="size-6 text-muted-foreground" /><h3 className="mt-4 font-display text-xl font-semibold text-earth">Enviar reporte a mi correo</h3><p className="mt-2 text-sm text-muted-foreground">Destinatario institucional fijo: {REPORT_RECIPIENT}. El envío requiere configurar un dominio de correo propio.</p><Button variant="outline" className="mt-5 w-full border-admin-line" disabled title="Configura primero un dominio de correo propio"><Mail />Correo pendiente de configuración</Button></article>
      </div>
      {timeline.length > 0 && <article className="mt-6 h-72 rounded-lg border border-admin-line bg-admin-surface p-4"><h3 className="font-display text-xl font-semibold text-earth">Evolución del alcance seleccionado</h3><div className="h-56" role="img" aria-label="Ventas simuladas y pedidos por fecha"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={timeline} margin={{ top: 15, right: 0, left: 0, bottom: 0 }}><CartesianGrid stroke="var(--admin-line)" vertical={false} /><XAxis dataKey="date" tick={{ fontSize: 11 }} /><YAxis yAxisId="sales" tick={{ fontSize: 11 }} /><YAxis yAxisId="orders" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar yAxisId="orders" dataKey="orders" name="Pedidos" fill="var(--secondary)" /><Line yAxisId="sales" dataKey="sales" name="Ventas simuladas" stroke="var(--primary)" strokeWidth={2} dot={false} /></ComposedChart></ResponsiveContainer></div></article>}
      <p className="mt-4 text-xs text-muted-foreground">Cuando el correo esté configurado, el mensaje incluirá un enlace privado y temporal de descarga; el servicio no admite archivos adjuntos.</p>
    </AdminDataState>
  </section>;
}

export function ArtisanPerformanceDialog({ artisan, data, onClose }: { artisan: AdminListItem | null; data: AdminCommercialData | undefined; onClose: () => void }) {
  const orders = artisan ? (data?.orders ?? []).filter((order) => order.items.some((item) => item.artisanId === artisan.user_id)) : [];
  const totals = artisan ? commercialTotals(orders, artisan.user_id) : null;
  const products = artisan ? productCommercialRows(data?.products ?? [], orders).filter((product) => product.artisanId === artisan.user_id) : [];
  return <Dialog open={!!artisan} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-4xl"><DialogHeader><DialogTitle className="flex items-center gap-2"><Store className="size-5 text-primary" />Desempeño de {artisan?.workshop_name}</DialogTitle><DialogDescription>Información comercial simulada del taller. La comisión no incluye envío.</DialogDescription></DialogHeader>{artisan && totals && <div className="space-y-6">
    <div className="rounded-lg border border-admin-line bg-admin-canvas p-4 text-sm"><p className="font-semibold text-earth">{artisan.profile?.full_name ?? "Artesano"}</p><p className="mt-1 text-muted-foreground">{verificationLabels[artisan.verification_status] ?? artisan.verification_status}{artisan.province?.department?.name ? ` · ${artisan.province.department.name}` : ""}</p></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><AdminStat label="Productos publicados" value={products.filter((product) => product.status === "published").length} /><AdminStat label="Unidades vendidas" value={totals.units} /><AdminStat label="Ventas simuladas" value={adminMoney(totals.subtotal)} /><AdminStat label="Pedidos" value={totals.orders} /><AdminStat label="Comisión AYNI" value={adminMoney(totals.commission)} /><AdminStat label="Ingreso del taller" value={adminMoney(totals.earnings)} helper="Antes de sus costos" /><AdminStat label="Entregado" value={adminMoney(totals.deliveredSubtotal)} /><AdminStat label="Inventario bajo" value={products.filter((product) => product.stock <= 3).length} helper="Incluye agotados" /></div>
    <section><h3 className="mb-3 font-display text-xl font-semibold text-earth">Productos e inventario</h3>{products.length ? <AdminTable label="Inventario del taller"><thead><tr><th className={adminTh}>Producto</th><th className={adminTh}>Stock</th><th className={adminTh}>Vendidas</th><th className={adminTh}>Ventas simuladas</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td className={adminTd}>{product.name}</td><td className={adminTd}>{product.stock}</td><td className={adminTd}>{product.unitsSold}</td><td className={adminTd}>{adminMoney(product.sales)}</td></tr>)}</tbody></AdminTable> : <p className="text-sm text-muted-foreground">Este taller todavía no tiene productos.</p>}</section>
    <section><h3 className="mb-3 font-display text-xl font-semibold text-earth">Historial de pedidos</h3>{orders.length ? <div className="divide-y divide-admin-line border-y border-admin-line">{orders.map((order) => <div key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div><p className="font-semibold">Pedido #{order.orderNumber}</p><p className="text-xs text-muted-foreground">{adminDateTime(order.createdAt)}</p></div><p>{orderStatusLabel[order.status] ?? order.status}</p></div>)}</div> : <p className="text-sm text-muted-foreground">Este taller todavía no tiene pedidos.</p>}</section>
  </div>}</DialogContent></Dialog>;
}
