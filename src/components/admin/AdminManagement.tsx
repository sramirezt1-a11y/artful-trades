import { useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AdminListItem } from "@/lib/admin-dashboard";
import { buyerCommercialRows, emptyAdminReportFilters, filterAdminOrders, orderStatusCounts, productCommercialRows, type AdminCommercialData, type AdminOrder, type AdminReportFilters } from "@/lib/admin-commerce";
import { orderStatusLabel, paymentLabel } from "@/lib/orders";
import { adminDate, adminDateTime, adminMoney, adminTd, adminTh, AdminDataState, AdminSectionHeading, AdminStat, AdminTable } from "@/components/admin/AdminUi";

const workshopNames = (artisans: AdminListItem[]) => new Map(artisans.map((artisan) => [artisan.user_id, artisan.workshop_name]));

export function AdminBuyers({ data, pending, error }: { data: AdminCommercialData | undefined; pending: boolean; error: boolean }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const rows = useMemo(() => buyerCommercialRows(data?.buyers ?? [], data?.orders ?? []).filter((buyer) => {
    const matches = `${buyer.fullName} ${buyer.email}`.toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es"));
    return matches && (filter === "all" || (filter === "with_orders" ? buyer.orders > 0 : buyer.orders === 0));
  }), [data, query, filter]);
  return <section>
    <AdminSectionHeading title="Compradores" description="Registro, actividad y monto acumulado de compras simuladas. Los pedidos pendientes y cancelados no suman al monto." />
    <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
      <label className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Buscar comprador" placeholder="Buscar nombre o correo…" className="border-admin-line bg-admin-surface pl-9" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <Select value={filter} onValueChange={setFilter}><SelectTrigger aria-label="Filtrar compradores" className="w-full border-admin-line bg-admin-surface"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos los compradores</SelectItem><SelectItem value="with_orders">Con pedidos</SelectItem><SelectItem value="without_orders">Sin pedidos</SelectItem></SelectContent></Select>
    </div>
    <AdminDataState pending={pending} error={error} empty={!pending && !error && rows.length === 0}>
      <AdminTable label="Compradores registrados"><thead><tr><th className={adminTh}>Comprador</th><th className={adminTh}>Correo</th><th className={adminTh}>Registro</th><th className={adminTh}>Pedidos</th><th className={adminTh}>Compras simuladas</th><th className={adminTh}>Último pedido</th></tr></thead><tbody>{rows.map((buyer) => <tr key={buyer.id}><td className={`${adminTd} font-semibold text-earth`}>{buyer.fullName}</td><td className={`${adminTd} break-all text-muted-foreground`}>{buyer.email}</td><td className={adminTd}>{adminDate(buyer.createdAt)}</td><td className={adminTd}>{buyer.orders}</td><td className={`${adminTd} font-semibold`}>{adminMoney(buyer.spent)}</td><td className={adminTd}>{buyer.lastOrderAt ? adminDateTime(buyer.lastOrderAt) : "Sin pedidos"}</td></tr>)}</tbody></AdminTable>
    </AdminDataState>
  </section>;
}

export function AdminOrders({ data, artisans, pending, error }: { data: AdminCommercialData | undefined; artisans: AdminListItem[]; pending: boolean; error: boolean }) {
  const [filters, setFilters] = useState<AdminReportFilters>(emptyAdminReportFilters);
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const names = workshopNames(artisans);
  const orders = filterAdminOrders(data?.orders ?? [], filters);
  const counts = orderStatusCounts(orders);
  const update = (patch: Partial<AdminReportFilters>) => setFilters((current) => ({ ...current, ...patch }));
  return <section>
    <AdminSectionHeading title="Pedidos" description="Consulta general de pedidos con importes, entrega, pago simulado y estado." />
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <AdminStat label="Pedidos filtrados" value={counts.all} /><AdminStat label="Pendientes" value={counts.pending} /><AdminStat label="Entregados" value={counts.delivered} /><AdminStat label="Cancelados" value={counts.cancelled} />
    </div>
    <ReportFilters artisans={artisans} filters={filters} onChange={update} />
    <AdminDataState pending={pending} error={error} empty={!pending && !error && orders.length === 0}>
      <AdminTable label="Pedidos registrados"><thead><tr><th className={adminTh}>Pedido / fecha</th><th className={adminTh}>Comprador</th><th className={adminTh}>Talleres y productos</th><th className={adminTh}>Importe</th><th className={adminTh}>Entrega</th><th className={adminTh}>Pago simulado</th><th className={adminTh}>Estado</th><th className={adminTh}><span className="sr-only">Detalle</span></th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}>
        <td className={adminTd}><p className="font-semibold text-earth">#{order.orderNumber}</p><p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">{adminDateTime(order.createdAt)}</p></td>
        <td className={adminTd}><p>{order.buyerName}</p><p className="mt-1 break-all text-xs text-muted-foreground">{order.buyerEmail}</p></td>
        <td className={adminTd}><p className="max-w-64 break-words text-xs text-muted-foreground">{[...new Set(order.items.map((item) => names.get(item.artisanId) ?? "Taller no disponible"))].join(", ")}</p><p className="mt-1 max-w-72 break-words">{order.items.map((item) => `${item.productName} ×${item.quantity}`).join(" | ")}</p></td>
        <td className={`${adminTd} whitespace-nowrap font-semibold`}>{adminMoney(order.total)}<p className="text-xs font-normal text-muted-foreground">Envío: {adminMoney(order.shippingCost)}</p></td>
        <td className={adminTd}>{[...new Set(order.items.map((item) => item.fulfillmentMethod === "pickup" ? "Recojo" : "Domicilio"))].join(" | ")}</td>
        <td className={adminTd}>{paymentLabel(order.paymentMethod, order.cardType)}</td><td className={`${adminTd} whitespace-nowrap`}>{orderStatusLabel[order.status] ?? order.status}</td>
        <td className={adminTd}><Button variant="ghost" size="sm" onClick={() => setSelected(order)}>Detalle<ChevronRight /></Button></td>
      </tr>)}</tbody></AdminTable>
    </AdminDataState>
    <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>Pedido #{selected?.orderNumber}</DialogTitle><DialogDescription>Detalle administrativo de una compra simulada. No representa un cobro real.</DialogDescription></DialogHeader>{selected && <div className="space-y-5 text-sm">
      <dl className="grid gap-4 sm:grid-cols-2"><div><dt className="text-muted-foreground">Comprador</dt><dd className="font-semibold">{selected.buyerName}</dd><dd className="break-all">{selected.buyerEmail}</dd></div><div><dt className="text-muted-foreground">Fecha y estado</dt><dd>{adminDateTime(selected.createdAt)}</dd><dd>{orderStatusLabel[selected.status] ?? selected.status}</dd></div></dl>
      <div className="divide-y divide-admin-line border-y border-admin-line">{selected.items.map((item) => <div key={item.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"><div><p className="font-semibold text-earth">{item.productName} × {item.quantity}</p><p className="text-xs text-muted-foreground">{names.get(item.artisanId) ?? "Taller no disponible"} · {item.fulfillmentMethod === "pickup" ? "Recojo en taller" : "Envío a domicilio"}</p></div><p className="whitespace-nowrap">{adminMoney(item.unitPrice)} c/u</p></div>)}</div>
      <div className="ml-auto max-w-xs space-y-2"><p className="flex justify-between gap-4"><span>Productos</span><strong>{adminMoney(selected.subtotal)}</strong></p><p className="flex justify-between gap-4"><span>Envío</span><strong>{adminMoney(selected.shippingCost)}</strong></p><p className="flex justify-between gap-4 text-base"><span>Total simulado</span><strong>{adminMoney(selected.total)}</strong></p></div>
    </div>}</DialogContent></Dialog>
  </section>;
}

export function ReportFilters({ artisans, filters, onChange }: { artisans: AdminListItem[]; filters: AdminReportFilters; onChange: (patch: Partial<AdminReportFilters>) => void }) {
  return <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <label className="text-xs font-medium text-muted-foreground">Desde<Input type="date" aria-label="Fecha desde" className="mt-1 border-admin-line bg-admin-surface" value={filters.from} max={filters.to || undefined} onChange={(event) => onChange({ from: event.target.value })} /></label>
    <label className="text-xs font-medium text-muted-foreground">Hasta<Input type="date" aria-label="Fecha hasta" className="mt-1 border-admin-line bg-admin-surface" value={filters.to} min={filters.from || undefined} onChange={(event) => onChange({ to: event.target.value })} /></label>
    <label className="text-xs font-medium text-muted-foreground">Taller<Select value={filters.artisanId} onValueChange={(artisanId) => onChange({ artisanId })}><SelectTrigger aria-label="Filtrar por taller" className="mt-1 w-full border-admin-line bg-admin-surface"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos los talleres</SelectItem>{artisans.filter((artisan) => !artisan.hidden_at).map((artisan) => <SelectItem key={artisan.user_id} value={artisan.user_id}>{artisan.workshop_name}</SelectItem>)}</SelectContent></Select></label>
    <label className="text-xs font-medium text-muted-foreground">Estado<Select value={filters.status} onValueChange={(status) => onChange({ status })}><SelectTrigger aria-label="Filtrar por estado del pedido" className="mt-1 w-full border-admin-line bg-admin-surface"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos los estados</SelectItem>{Object.entries(orderStatusLabel).map(([status, label]) => <SelectItem key={status} value={status}>{label}</SelectItem>)}</SelectContent></Select></label>
  </div>;
}

export function AdminProducts({ data, artisans, pending, error }: { data: AdminCommercialData | undefined; artisans: AdminListItem[]; pending: boolean; error: boolean }) {
  const [query, setQuery] = useState(""); const [artisanId, setArtisanId] = useState("all"); const [stock, setStock] = useState("all");
  const names = workshopNames(artisans);
  const rows = productCommercialRows(data?.products ?? [], data?.orders ?? []).filter((product) => (artisanId === "all" || product.artisanId === artisanId) && (stock === "all" || product.inventoryState === stock) && `${product.name} ${product.category} ${names.get(product.artisanId) ?? ""}`.toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es")));
  const all = productCommercialRows(data?.products ?? [], data?.orders ?? []);
  return <section>
    <AdminSectionHeading title="Productos e inventario" description="Existencias actuales y unidades vendidas calculadas con los precios históricos de cada pedido." />
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4"><AdminStat label="Productos publicados" value={all.filter((product) => product.status === "published").length} /><AdminStat label="Agotados" value={all.filter((product) => product.inventoryState === "agotado").length} /><AdminStat label="Bajo stock" value={all.filter((product) => product.inventoryState === "bajo").length} helper="3 unidades o menos" /><AdminStat label="Más vendido" value={all[0]?.name ?? "—"} helper={all[0] ? `${all[0].unitsSold} unidades` : "Sin ventas"} /></div>
    <div className="mb-5 grid gap-3 md:grid-cols-3"><label className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Buscar producto" placeholder="Buscar producto, taller o categoría…" className="border-admin-line bg-admin-surface pl-9" value={query} onChange={(event) => setQuery(event.target.value)} /></label><Select value={artisanId} onValueChange={setArtisanId}><SelectTrigger aria-label="Filtrar productos por taller" className="w-full border-admin-line bg-admin-surface"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos los talleres</SelectItem>{artisans.map((artisan) => <SelectItem key={artisan.user_id} value={artisan.user_id}>{artisan.workshop_name}</SelectItem>)}</SelectContent></Select><Select value={stock} onValueChange={setStock}><SelectTrigger aria-label="Filtrar por inventario" className="w-full border-admin-line bg-admin-surface"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todo el inventario</SelectItem><SelectItem value="disponible">Disponible</SelectItem><SelectItem value="bajo">Bajo stock</SelectItem><SelectItem value="agotado">Agotado</SelectItem></SelectContent></Select></div>
    <AdminDataState pending={pending} error={error} empty={!pending && !error && rows.length === 0}><AdminTable label="Productos e inventario"><thead><tr><th className={adminTh}>Producto</th><th className={adminTh}>Taller</th><th className={adminTh}>Categoría</th><th className={adminTh}>Precio actual</th><th className={adminTh}>Stock</th><th className={adminTh}>Vendidas</th><th className={adminTh}>Ventas históricas simuladas</th></tr></thead><tbody>{rows.map((product) => <tr key={product.id}><td className={`${adminTd} font-semibold text-earth`}>{product.name}<p className="mt-1 text-xs font-normal text-muted-foreground">{product.status === "published" ? "Publicado" : "Borrador"}</p></td><td className={adminTd}>{names.get(product.artisanId) ?? "Taller no disponible"}</td><td className={adminTd}>{product.category}</td><td className={`${adminTd} whitespace-nowrap`}>{adminMoney(product.price)}</td><td className={adminTd}><span className={product.inventoryState === "disponible" ? "text-secondary" : "text-destructive"}>{product.stock} · {product.inventoryState === "agotado" ? "Agotado" : product.inventoryState === "bajo" ? "Bajo stock" : "Disponible"}</span></td><td className={adminTd}>{product.unitsSold}</td><td className={`${adminTd} whitespace-nowrap`}>{adminMoney(product.sales)}</td></tr>)}</tbody></AdminTable></AdminDataState>
  </section>;
}
