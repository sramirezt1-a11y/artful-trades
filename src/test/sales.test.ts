import { describe, expect, it } from "vitest";
import { periodRange, summarize, type SaleLine } from "@/lib/sales";
import { presenceSchema, storySchema } from "@/lib/validation";

const l = (o: Partial<SaleLine>): SaleLine => ({ order_id: "a", created_at: "2026-10-03T12:00:00", status: "completed", product_name: "Manta", unit_price: 100, quantity: 1, ...o });

describe("ventas", () => {
  it("excluye pedidos cancelados", () => {
    const s = summarize([l({}), l({ order_id: "b", status: "cancelled", unit_price: 500 })]);
    expect(s.revenue).toBe(100);
    expect(s.orders).toBe(1);
  });
  it("excluye pedidos sin pagar", () => {
    expect(summarize([l({ status: "pending" })]).revenue).toBe(0);
  });
  it("calcula ticket promedio y producto más vendido", () => {
    const s = summarize([l({ quantity: 2 }), l({ order_id: "b", product_name: "Chullo", unit_price: 50 })]);
    expect(s.revenue).toBe(250);
    expect(s.avgTicket).toBe(125);
    expect(s.topProduct).toEqual({ name: "Manta", units: 2 });
  });
  it("filtra por mes anterior", () => {
    const r = periodRange("last_month", new Date(2026, 9, 6));
    const s = summarize([l({}), l({ order_id: "b", created_at: "2026-09-15T10:00:00", unit_price: 70 })], r);
    expect(s.revenue).toBe(70);
  });
  it("mes con más ventas", () => {
    const s = summarize([l({}), l({ order_id: "b", created_at: "2026-09-15T10:00:00", unit_price: 300 })]);
    expect(s.bestMonth?.longLabel).toBe("Septiembre 2026");
  });
});

describe("perfil opcional", () => {
  it("todas las redes y el video vacíos son válidos", () => {
    const r = presenceSchema.safeParse({ instagram_url: "", tiktok_url: "", facebook_url: "", video_url: "" });
    expect(r.success && r.data.instagram_url).toBe(null);
  });
  it("acepta solo Instagram sin https", () => {
    const r = presenceSchema.parse({ instagram_url: "instagram.com/ayni", tiktok_url: "", facebook_url: "", video_url: "" });
    expect(r.instagram_url).toBe("https://instagram.com/ayni");
  });
  it("rechaza un enlace de otra red en Instagram", () => {
    expect(presenceSchema.safeParse({ instagram_url: "https://tiktok.com/@x", tiktok_url: "", facebook_url: "", video_url: "" }).success).toBe(false);
  });
  it("video: acepta YouTube y rechaza otros sitios", () => {
    const base = { instagram_url: "", tiktok_url: "", facebook_url: "" };
    expect(presenceSchema.safeParse({ ...base, video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }).success).toBe(true);
    expect(presenceSchema.safeParse({ ...base, video_url: "youtu.be/dQw4w9WgXcQ" }).success).toBe(true);
    expect(presenceSchema.safeParse({ ...base, video_url: "https://vimeo.com/123456" }).success).toBe(false);
  });
  it("historia vacía es válida y años > 100 no", () => {
    const empty = { story: "", years_experience: "", team: "", work_meaning: "", inspiration: "" };
    expect(storySchema.safeParse(empty).success).toBe(true);
    expect(storySchema.safeParse({ ...empty, years_experience: "150" }).success).toBe(false);
  });
});

import { commissionTotals, lineCommission } from "@/lib/sales";
describe("AYNI commission 10% (products only)", () => {
  it("one product S/100 + S/15 shipping → S/10 commission, S/90 earnings", () => {
    expect(commissionTotals([{ unit_price: 100, quantity: 1 }])).toEqual({ subtotal: 100, commission: 10, earnings: 90 });
  });
  it("several lines with quantities are summed per line", () => {
    expect(lineCommission(45, 3)).toBe(13.5);
    expect(commissionTotals([{ unit_price: 45, quantity: 3 }, { unit_price: 12.35, quantity: 1 }])).toEqual({ subtotal: 147.35, commission: 14.74, earnings: 132.61 });
  });
  it("each artisan's lines are computed separately", () => {
    const a = commissionTotals([{ unit_price: 80, quantity: 1 }]);
    const b = commissionTotals([{ unit_price: 40, quantity: 2 }]);
    expect([a.commission, b.commission]).toEqual([8, 8]);
  });
  it("summary excludes pending orders", () => {
    const s = summarize([l({ unit_price: 100 }), l({ order_id: "b", status: "pending", unit_price: 50 })]);
    expect([s.revenue, s.commission, s.earnings]).toEqual([100, 10, 90]);
  });
});

describe("regla de comisión del negocio", () => {
  it("A S/100×1 + B S/50×2 → comisión S/20, ganancia S/180", () => {
    expect(commissionTotals([{ unit_price: 100, quantity: 1 }, { unit_price: 50, quantity: 2 }])).toEqual({ subtotal: 200, commission: 20, earnings: 180 });
  });
  it("excluye pedidos cancelados de la comisión", () => {
    const s = summarize([l({ unit_price: 100 }), l({ order_id: "b", status: "cancelled", unit_price: 50, quantity: 2 })]);
    expect([s.revenue, s.commission, s.earnings]).toEqual([100, 10, 90]);
  });
  it("ingresos − comisión = ganancia sin errores de decimales", () => {
    const s = summarize([l({ unit_price: 0.1 }), l({ order_id: "b", unit_price: 0.2 })]);
    expect(s.revenue).toBe(0.3);
  });
});
