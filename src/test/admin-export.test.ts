import { describe, expect, it } from "vitest";
import { read } from "xlsx";
import { createAdminCsv, createAdminExcel, neutralizeSpreadsheetText } from "@/lib/admin-export";
import { emptyAdminReportFilters, type AdminCommercialData } from "@/lib/admin-commerce";

const data: AdminCommercialData = {
  generatedAt: "2026-12-02T00:00:00Z",
  buyers: [{ id: "buyer", fullName: "María", email: "maria@example.test", createdAt: "2026-11-01T12:00:00Z" }],
  products: [
    { id: "p1", artisanId: "a1", name: "Vaso", category: "Cerámica", price: 30, stock: 2, status: "published", createdAt: "2026-11-01T12:00:00Z" },
    { id: "p2", artisanId: "a2", name: "Manta", category: "Textil", price: 40, stock: 5, status: "published", createdAt: "2026-11-01T12:00:00Z" },
  ],
  orders: [{
    id: "o1", orderNumber: 42, buyerId: "buyer", buyerName: "María", buyerEmail: "maria@example.test", status: "delivered", createdAt: "2026-12-01T12:00:00Z", subtotal: 70, shippingCost: 12, total: 82, paymentMethod: "yape", cardType: null, paymentProvider: "demo",
    items: [
      { id: "i1", productId: "p1", artisanId: "a1", productName: "Vaso", unitPrice: 30, quantity: 1, fulfillmentMethod: "delivery", fulfillmentStatus: "delivered" },
      { id: "i2", productId: "p2", artisanId: "a2", productName: "Manta", unitPrice: 20, quantity: 2, fulfillmentMethod: "delivery", fulfillmentStatus: "delivered" },
    ],
  }],
};
const artisans = [
  { user_id: "a1", workshop_name: "Taller Uno", verification_status: "verified", created_at: "2026-11-01T12:00:00Z", profile: { full_name: "Ana", email: "ana@example.test" }, province: null },
  { user_id: "a2", workshop_name: "Taller Dos", verification_status: "verified", created_at: "2026-11-01T12:00:00Z", profile: { full_name: "Luz", email: "luz@example.test" }, province: null },
];
const input = { data, artisans, filters: emptyAdminReportFilters };

describe("admin report files", () => {
  it("creates the requested eight Excel sheets", async () => {
    const bytes = await createAdminExcel(input);
    const workbook = read(bytes, { type: "array" });
    expect(workbook.SheetNames).toEqual(["Resumen general", "Artesanos", "Compradores", "Pedidos", "Ventas por artesano", "Productos e inventario", "Comisiones AYNI", "Métricas desempeño"]);
  });

  it("exports one row per order and workshop without duplicating product amounts", async () => {
    const workbook = read(await createAdminExcel(input), { type: "array" });
    const sheet = workbook.Sheets["Pedidos"];
    expect(sheet).toBeDefined();
    const rows = read(await createAdminExcel(input), { type: "array" }).Sheets["Pedidos"]!;
    const a1 = rows["H2"]?.v;
    const a2 = rows["H3"]?.v;
    expect(a1).toBe(30);
    expect(a2).toBe(40);
    expect(a1 + a2).toBe(70);
  });

  it("creates UTF-8 CSV compatible with Sheets and scoped to one workshop", () => {
    const csv = createAdminCsv({ ...input, filters: { ...emptyAdminReportFilters, artisanId: "a1" } });
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain("Taller Uno");
    expect(csv).not.toContain("Taller Dos");
    expect(csv).toContain("Pedido,Fecha");
  });

  it("neutralizes formula-leading text in CSV cells but keeps numbers intact", () => {
    for (const value of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\tcmd"]) {
      expect(neutralizeSpreadsheetText(value)).toBe(`'${value}`);
    }
    expect(neutralizeSpreadsheetText("María Quispe")).toBe("María Quispe");
    expect(neutralizeSpreadsheetText(-12.5)).toBe("-12.5");
  });
});
