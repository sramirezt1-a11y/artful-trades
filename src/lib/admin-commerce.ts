import { commissionTotals } from "@/lib/sales";

export const LOW_STOCK_THRESHOLD = 3;

export interface AdminBuyer {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
}

export interface AdminOrderItem {
  id: string;
  productId: string | null;
  artisanId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  fulfillmentMethod: string | null;
  fulfillmentStatus: string | null;
}

export interface AdminOrder {
  id: string;
  orderNumber: number;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  status: string;
  createdAt: string;
  subtotal: number;
  shippingCost: number;
  total: number;
  paymentMethod: string | null;
  cardType: string | null;
  paymentProvider: string | null;
  items: AdminOrderItem[];
}

export interface AdminProduct {
  id: string;
  artisanId: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  status: string;
  createdAt: string;
}

export interface AdminCommercialData {
  generatedAt: string;
  buyers: AdminBuyer[];
  orders: AdminOrder[];
  products: AdminProduct[];
}

export interface AdminReportFilters {
  from: string;
  to: string;
  artisanId: string;
  status: string;
}

export const emptyAdminReportFilters: AdminReportFilters = {
  from: "",
  to: "",
  artisanId: "all",
  status: "all",
};

/** Pending and cancelled orders never enter commercial totals. */
export function isCountedSale(status: string) {
  return status !== "pending" && status !== "cancelled";
}

export function isDelivered(status: string) {
  return status === "delivered" || status === "completed";
}

export function peruDateKey(value: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function filterAdminOrders(orders: readonly AdminOrder[], filters: AdminReportFilters) {
  return orders.filter((order) => {
    const day = peruDateKey(order.createdAt);
    return (
      (!filters.from || day >= filters.from) &&
      (!filters.to || day <= filters.to) &&
      (filters.status === "all" || order.status === filters.status) &&
      (filters.artisanId === "all" || order.items.some((item) => item.artisanId === filters.artisanId))
    );
  });
}

export function itemsForScope(order: AdminOrder, artisanId = "all") {
  return artisanId === "all" ? order.items : order.items.filter((item) => item.artisanId === artisanId);
}

export function commercialTotals(orders: readonly AdminOrder[], artisanId = "all") {
  const saleLines = orders.flatMap((order) =>
    isCountedSale(order.status)
      ? itemsForScope(order, artisanId).map((item) => ({
          unit_price: item.unitPrice,
          quantity: item.quantity,
        }))
      : [],
  );
  const deliveredLines = orders.flatMap((order) =>
    isDelivered(order.status)
      ? itemsForScope(order, artisanId).map((item) => ({
          unit_price: item.unitPrice,
          quantity: item.quantity,
        }))
      : [],
  );
  const projected = commissionTotals(saleLines);
  const delivered = commissionTotals(deliveredLines);
  const orderIds = new Set(
    orders
      .filter((order) => isCountedSale(order.status) && itemsForScope(order, artisanId).length > 0)
      .map((order) => order.id),
  );
  return {
    ...projected,
    deliveredSubtotal: delivered.subtotal,
    deliveredCommission: delivered.commission,
    deliveredEarnings: delivered.earnings,
    orders: orderIds.size,
    units: saleLines.reduce((sum, line) => sum + line.quantity, 0),
    averageTicket: orderIds.size ? projected.subtotal / orderIds.size : 0,
  };
}

export interface ArtisanCommercialTotal {
  artisanId: string;
  subtotal: number;
  commission: number;
  earnings: number;
  deliveredSubtotal: number;
  deliveredCommission: number;
  deliveredEarnings: number;
  units: number;
  orders: number;
}

export function salesByArtisan(orders: readonly AdminOrder[]): ArtisanCommercialTotal[] {
  const ids = [...new Set(orders.flatMap((order) => order.items.map((item) => item.artisanId)))];
  return ids
    .map((artisanId) => ({ artisanId, ...commercialTotals(orders, artisanId) }))
    .sort((a, b) => b.subtotal - a.subtotal || a.artisanId.localeCompare(b.artisanId));
}

export function buyerCommercialRows(buyers: readonly AdminBuyer[], orders: readonly AdminOrder[]) {
  return buyers
    .map((buyer) => {
      const own = orders.filter((order) => order.buyerId === buyer.id);
      const paid = own.filter((order) => isCountedSale(order.status));
      return {
        ...buyer,
        orders: own.length,
        spent: paid.reduce((sum, order) => sum + order.total, 0),
        lastOrderAt: own.map((order) => order.createdAt).sort().at(-1) ?? null,
      };
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function productCommercialRows(products: readonly AdminProduct[], orders: readonly AdminOrder[]) {
  const units = new Map<string, number>();
  const revenue = new Map<string, number>();
  for (const order of orders) {
    if (!isCountedSale(order.status)) continue;
    for (const item of order.items) {
      if (!item.productId) continue;
      units.set(item.productId, (units.get(item.productId) ?? 0) + item.quantity);
      revenue.set(
        item.productId,
        (revenue.get(item.productId) ?? 0) + Math.round(item.unitPrice * 100) * item.quantity / 100,
      );
    }
  }
  return products
    .map((product) => ({
      ...product,
      unitsSold: units.get(product.id) ?? 0,
      sales: revenue.get(product.id) ?? 0,
      inventoryState: product.stock === 0 ? "agotado" : product.stock <= LOW_STOCK_THRESHOLD ? "bajo" : "disponible",
    }))
    .sort((a, b) => b.unitsSold - a.unitsSold || a.name.localeCompare(b.name, "es"));
}

export function orderStatusCounts(orders: readonly AdminOrder[]) {
  return {
    all: orders.length,
    pending: orders.filter((order) => order.status === "pending").length,
    delivered: orders.filter((order) => isDelivered(order.status)).length,
    cancelled: orders.filter((order) => order.status === "cancelled").length,
  };
}

export function adminTimeline(orders: readonly AdminOrder[], buyers: readonly AdminBuyer[]) {
  const days = new Map<string, { date: string; sales: number; orders: number; registrations: number }>();
  const get = (date: string) => {
    const current = days.get(date) ?? { date, sales: 0, orders: 0, registrations: 0 };
    days.set(date, current);
    return current;
  };
  for (const order of orders) {
    if (!isCountedSale(order.status)) continue;
    const row = get(peruDateKey(order.createdAt));
    row.orders += 1;
    row.sales += commissionTotals(order.items.map((item) => ({ unit_price: item.unitPrice, quantity: item.quantity }))).subtotal;
  }
  for (const buyer of buyers) get(peruDateKey(buyer.createdAt)).registrations += 1;
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}
