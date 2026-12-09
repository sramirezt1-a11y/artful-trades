import type { AdminListItem } from "@/lib/admin-dashboard";
import {
  adminTimeline,
  buyerCommercialRows,
  commercialTotals,
  filterAdminOrders,
  itemsForScope,
  orderStatusCounts,
  productCommercialRows,
  salesByArtisan,
  type AdminCommercialData,
  type AdminOrder,
  type AdminReportFilters,
} from "@/lib/admin-commerce";
import { orderStatusLabel, paymentLabel } from "@/lib/orders";
import { verificationLabels } from "@/lib/verification";

export interface AdminReportInput {
  data: AdminCommercialData;
  artisans: AdminListItem[];
  filters: AdminReportFilters;
}

const money = (value: number) => Math.round(value * 100) / 100;
const dateTime = (value: string) => new Date(value).toLocaleString("es-PE", { timeZone: "America/Lima" });

function orderArtisanRows(orders: readonly AdminOrder[], filters: AdminReportFilters) {
  return orders.flatMap((order) => {
    const artisanIds = [...new Set(itemsForScope(order, filters.artisanId).map((item) => item.artisanId))];
    return artisanIds.map((artisanId) => {
      const items = order.items.filter((item) => item.artisanId === artisanId);
      const subtotal = items.reduce((sum, item) => sum + Math.round(item.unitPrice * 100) * item.quantity, 0) / 100;
      const commission = items.reduce((sum, item) => sum + Math.round(Math.round(item.unitPrice * 100) * item.quantity * 0.1) / 100, 0);
      return {
        Pedido: order.orderNumber,
        Fecha: dateTime(order.createdAt),
        Comprador: order.buyerName,
        Correo: order.buyerEmail,
        "ID del taller": artisanId,
        Productos: items.map((item) => `${item.productName} × ${item.quantity}`).join(" | "),
        Cantidades: items.reduce((sum, item) => sum + item.quantity, 0),
        "Importe de productos simulado (S/)": money(subtotal),
        "Comisión AYNI simulada (S/)": money(commission),
        "Ingreso del taller antes de costos (S/)": money(subtotal - commission),
        Entrega: [...new Set(items.map((item) => item.fulfillmentMethod === "pickup" ? "Recojo en taller" : "Envío a domicilio"))].join(" | "),
        "Pago simulado": paymentLabel(order.paymentMethod, order.cardType),
        Estado: orderStatusLabel[order.status] ?? order.status,
      };
    });
  });
}

export function buildAdminReportSheets({ data, artisans, filters }: AdminReportInput) {
  const orders = filterAdminOrders(data.orders, filters);
  const selectedArtisans = filters.artisanId === "all"
    ? artisans.filter((artisan) => !artisan.hidden_at)
    : artisans.filter((artisan) => artisan.user_id === filters.artisanId);
  const artisanName = new Map(artisans.map((artisan) => [artisan.user_id, artisan.workshop_name]));
  const totals = commercialTotals(orders, filters.artisanId);
  const statuses = orderStatusCounts(orders);
  const artisanSales = salesByArtisan(orders).filter((row) => filters.artisanId === "all" || row.artisanId === filters.artisanId);
  const scopedBuyerIds = new Set(orders.map((order) => order.buyerId));
  const buyers = buyerCommercialRows(
    filters.artisanId === "all" ? data.buyers : data.buyers.filter((buyer) => scopedBuyerIds.has(buyer.id)),
    orders,
  );
  const products = productCommercialRows(
    filters.artisanId === "all" ? data.products : data.products.filter((product) => product.artisanId === filters.artisanId),
    orders,
  );
  const orderRows = orderArtisanRows(orders, filters).map((row) => ({ ...row, Taller: artisanName.get(row["ID del taller"]) ?? "Taller no disponible" }));

  const summary = [
    { Indicador: "Alcance", Valor: filters.artisanId === "all" ? "General" : artisanName.get(filters.artisanId) ?? "Taller seleccionado" },
    { Indicador: "Desde", Valor: filters.from || "Todo el historial" },
    { Indicador: "Hasta", Valor: filters.to || "Todo el historial" },
    { Indicador: "Compradores registrados", Valor: data.buyers.length },
    { Indicador: "Artesanos activos", Valor: artisans.filter((artisan) => !artisan.hidden_at).length },
    { Indicador: "Productos publicados", Valor: products.filter((product) => product.status === "published").length },
    { Indicador: "Pedidos del alcance", Valor: statuses.all },
    { Indicador: "Pedidos pendientes", Valor: statuses.pending },
    { Indicador: "Pedidos entregados", Valor: statuses.delivered },
    { Indicador: "Pedidos cancelados", Valor: statuses.cancelled },
    { Indicador: "Ventas simuladas de productos (S/)", Valor: money(totals.subtotal) },
    { Indicador: "Ticket promedio simulado (S/)", Valor: money(totals.averageTicket) },
    { Indicador: "Comisión AYNI proyectada simulada (S/)", Valor: money(totals.commission) },
    { Indicador: "Comisión AYNI entregada simulada (S/)", Valor: money(totals.deliveredCommission) },
    { Indicador: "Ingreso de talleres antes de costos (S/)", Valor: money(totals.earnings) },
    { Indicador: "Nota", Valor: "Importes simulados. La comisión es 10% por línea de producto; el envío no genera comisión." },
  ];

  return {
    "Resumen general": summary,
    Artesanos: selectedArtisans.map((artisan) => {
      const sale = artisanSales.find((row) => row.artisanId === artisan.user_id);
      return {
        Taller: artisan.workshop_name,
        Artesano: artisan.profile?.full_name ?? "",
        Correo: artisan.profile?.email ?? "",
        Registro: dateTime(artisan.created_at),
        Verificación: verificationLabels[artisan.verification_status] ?? artisan.verification_status,
        "Productos publicados": products.filter((product) => product.artisanId === artisan.user_id && product.status === "published").length,
        "Unidades vendidas": sale?.units ?? 0,
        "Ventas simuladas (S/)": money(sale?.subtotal ?? 0),
        "Comisión AYNI (S/)": money(sale?.commission ?? 0),
        "Ingreso antes de costos (S/)": money(sale?.earnings ?? 0),
      };
    }),
    Compradores: buyers.map((buyer) => ({
      Nombre: buyer.fullName,
      Correo: buyer.email,
      Registro: dateTime(buyer.createdAt),
      Pedidos: buyer.orders,
      "Compras simuladas acumuladas (S/)": money(buyer.spent),
      "Último pedido": buyer.lastOrderAt ? dateTime(buyer.lastOrderAt) : "Sin pedidos",
    })),
    Pedidos: orderRows,
    "Ventas por artesano": artisanSales.map((row) => ({
      Taller: artisanName.get(row.artisanId) ?? "Taller no disponible",
      Pedidos: row.orders,
      "Unidades vendidas": row.units,
      "Ventas simuladas (S/)": money(row.subtotal),
      "Ticket promedio por taller (S/)": money(row.orders ? row.subtotal / row.orders : 0),
    })),
    "Productos e inventario": products.map((product) => ({
      Producto: product.name,
      Taller: artisanName.get(product.artisanId) ?? "Taller no disponible",
      Categoría: product.category,
      "Precio actual (S/)": money(product.price),
      Stock: product.stock,
      "Unidades vendidas": product.unitsSold,
      "Ventas históricas simuladas (S/)": money(product.sales),
      Estado: product.status === "published" ? "Publicado" : "Borrador",
      Inventario: product.inventoryState === "agotado" ? "Agotado" : product.inventoryState === "bajo" ? "Bajo stock" : "Disponible",
    })),
    "Comisiones AYNI": artisanSales.map((row) => ({
      Taller: artisanName.get(row.artisanId) ?? "Taller no disponible",
      "Base proyectada de productos (S/)": money(row.subtotal),
      "Comisión proyectada 10% (S/)": money(row.commission),
      "Ingreso proyectado 90% antes de costos (S/)": money(row.earnings),
      "Base entregada de productos (S/)": money(row.deliveredSubtotal),
      "Comisión entregada 10% (S/)": money(row.deliveredCommission),
      "Ingreso entregado antes de costos (S/)": money(row.deliveredEarnings),
      "Envío comisionable (S/)": 0,
    })),
    "Métricas desempeño": adminTimeline(orders, filters.artisanId === "all" ? data.buyers : data.buyers.filter((buyer) => scopedBuyerIds.has(buyer.id))).map((row) => ({
      Fecha: row.date,
      "Ventas simuladas (S/)": money(row.sales),
      Pedidos: row.orders,
      "Registros de compradores": row.registrations,
    })),
  };
}

export type AdminReportSheets = ReturnType<typeof buildAdminReportSheets>;

export async function createAdminExcel(input: AdminReportInput): Promise<Uint8Array> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.utils.book_new();
  const sheets = buildAdminReportSheets(input);
  for (const [name, rows] of Object.entries(sheets)) {
    const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Información: "Sin datos para este alcance" }]);
    sheet["!cols"] = Object.keys(rows[0] ?? { Información: "" }).map((key) => ({ wch: Math.min(48, Math.max(14, key.length + 2)) }));
    XLSX.utils.book_append_sheet(workbook, sheet, name);
  }
  return XLSX.write(workbook, { type: "array", bookType: "xlsx", compression: true }) as Uint8Array;
}

/** Text starting with a formula character is prefixed with ' so spreadsheets show it as text instead of running it. */
export function neutralizeSpreadsheetText(value: unknown) {
  const text = String(value ?? "");
  return typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function csvCell(value: unknown) {
  const text = neutralizeSpreadsheetText(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function createAdminCsv(input: AdminReportInput) {
  const orders = filterAdminOrders(input.data.orders, input.filters);
  const rows = orderArtisanRows(orders, input.filters).map((row) => ({
    ...row,
    Taller: input.artisans.find((artisan) => artisan.user_id === row["ID del taller"])?.workshop_name ?? "Taller no disponible",
  }));
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  if (!headers.length) return "\ufeffInformación\r\nSin datos para este alcance\r\n";
  return `\ufeff${headers.map(csvCell).join(",")}\r\n${rows.map((row) => headers.map((header) => csvCell(row[header as keyof typeof row])).join(",")).join("\r\n")}\r\n`;
}

export function saveBlob(content: BlobPart, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadAdminExcel(input: AdminReportInput) {
  const bytes = await createAdminExcel(input);
  const copy = new Uint8Array(bytes);
  saveBlob(copy.buffer, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "ayni-reporte-administrativo.xlsx");
}

export function downloadAdminCsv(input: AdminReportInput) {
  saveBlob(createAdminCsv(input), "text/csv;charset=utf-8", "ayni-pedidos-google-sheets.csv");
}
