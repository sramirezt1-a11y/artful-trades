import { describe, expect, it } from "vitest";
import { commercialTotals, emptyAdminReportFilters, filterAdminOrders, orderStatusCounts, productCommercialRows, salesByArtisan, type AdminOrder, type AdminProduct } from "@/lib/admin-commerce";

const order = (patch: Partial<AdminOrder> = {}): AdminOrder => ({
  id: "order-1",
  orderNumber: 1,
  buyerId: "buyer-1",
  buyerName: "Compradora",
  buyerEmail: "buyer@example.test",
  status: "paid",
  createdAt: "2026-12-01T12:00:00-05:00",
  subtotal: 100,
  shippingCost: 15,
  total: 115,
  paymentMethod: "card",
  cardType: "credit",
  paymentProvider: "demo",
  items: [
    { id: "line-1", productId: "product-1", artisanId: "artisan-1", productName: "Cerámica", unitPrice: 60, quantity: 1, fulfillmentMethod: "delivery", fulfillmentStatus: "received" },
    { id: "line-2", productId: "product-2", artisanId: "artisan-2", productName: "Tejido", unitPrice: 20, quantity: 2, fulfillmentMethod: "pickup", fulfillmentStatus: "ready" },
  ],
  ...patch,
});

describe("admin commercial calculations", () => {
  it("charges exactly 10% per product line and never commissions shipping", () => {
    const totals = commercialTotals([order()]);
    expect(totals.subtotal).toBe(100);
    expect(totals.commission).toBe(10);
    expect(totals.earnings).toBe(90);
  });

  it("excludes pending and cancelled orders", () => {
    expect(commercialTotals([order({ id: "pending", status: "pending" }), order({ id: "cancelled", status: "cancelled" })]).subtotal).toBe(0);
    expect(orderStatusCounts([order({ status: "pending" }), order({ id: "cancelled", status: "cancelled" })])).toEqual({ all: 2, pending: 1, delivered: 0, cancelled: 1 });
  });

  it("allocates a shared order to each workshop without duplicating either amount", () => {
    const rows = salesByArtisan([order()]);
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.artisanId === "artisan-1")).toMatchObject({ subtotal: 60, commission: 6, earnings: 54 });
    expect(rows.find((row) => row.artisanId === "artisan-2")).toMatchObject({ subtotal: 40, commission: 4, earnings: 36 });
    expect(rows.reduce((sum, row) => sum + row.subtotal, 0)).toBe(100);
  });

  it("separates projected and delivered commissions", () => {
    const totals = commercialTotals([order(), order({ id: "delivered", status: "delivered" })]);
    expect(totals.commission).toBe(20);
    expect(totals.deliveredCommission).toBe(10);
    expect(totals.deliveredSubtotal).toBe(100);
  });

  it("uses historical order prices rather than the current catalog price", () => {
    const products: AdminProduct[] = [{ id: "product-1", artisanId: "artisan-1", name: "Cerámica", category: "Cerámica", price: 999, stock: 8, status: "published", createdAt: "2026-01-01" }];
    expect(productCommercialRows(products, [order()])[0]).toMatchObject({ unitsSold: 1, sales: 60 });
  });

  it("marks stock 3 as low and stock 0 as exhausted", () => {
    const base: AdminProduct = { id: "p", artisanId: "a", name: "Pieza", category: "Textil", price: 10, stock: 3, status: "published", createdAt: "2026-01-01" };
    expect(productCommercialRows([base], [])[0]?.inventoryState).toBe("bajo");
    expect(productCommercialRows([{ ...base, stock: 0 }], [])[0]?.inventoryState).toBe("agotado");
    expect(productCommercialRows([{ ...base, stock: 4 }], [])[0]?.inventoryState).toBe("disponible");
  });

  it("filters dates using the Peru calendar day", () => {
    const late = order({ createdAt: "2026-12-02T04:30:00Z" });
    expect(filterAdminOrders([late], { ...emptyAdminReportFilters, from: "2026-12-01", to: "2026-12-01" })).toHaveLength(1);
    expect(filterAdminOrders([late], { ...emptyAdminReportFilters, from: "2026-12-02", to: "2026-12-02" })).toHaveLength(0);
  });
});
