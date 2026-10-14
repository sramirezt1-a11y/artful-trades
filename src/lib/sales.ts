export type Period = "this_month" | "last_month" | "last_3" | "last_6" | "this_year" | "month";

export const periodLabel: Record<Period, string> = {
  this_month: "Este mes",
  last_month: "Mes anterior",
  last_3: "Últimos 3 meses",
  last_6: "Últimos 6 meses",
  this_year: "Este año",
  month: "Mes y año",
};

export const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

/** [start, end) range for a period, in local time. */
export function periodRange(p: Period, now = new Date(), pick?: { month: number; year: number }) {
  const y = now.getFullYear(), m = now.getMonth();
  switch (p) {
    case "this_month": return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1) };
    case "last_month": return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
    case "last_3": return { start: new Date(y, m - 2, 1), end: new Date(y, m + 1, 1) };
    case "last_6": return { start: new Date(y, m - 5, 1), end: new Date(y, m + 1, 1) };
    case "this_year": return { start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1) };
    case "month": {
      const pm = pick?.month ?? m, py = pick?.year ?? y;
      return { start: new Date(py, pm, 1), end: new Date(py, pm + 1, 1) };
    }
  }
}

export type SaleLine = {
  order_id: string;
  created_at: string;
  status: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  location?: string | null;
};

/** Only paid orders count: unpaid (pending) and cancelled orders are excluded. */
export function summarize(lines: SaleLine[], range?: { start: Date; end: Date }) {
  const valid = lines.filter((l) => {
    if (l.status === "cancelled" || l.status === "pending") return false;
    if (!range) return true;
    const d = new Date(l.created_at);
    return d >= range.start && d < range.end;
  });
  const revenue = valid.reduce((s, l) => s + Number(l.unit_price) * l.quantity, 0);
  const orders = new Set(valid.map((l) => l.order_id)).size;
  const units = valid.reduce((s, l) => s + l.quantity, 0);
  const byProduct = new Map<string, number>();
  const byLoc = new Map<string, number>();
  const byMonth = new Map<string, number>();
  const locOrders = new Map<string, Set<string>>();
  valid.forEach((l) => {
    byProduct.set(l.product_name, (byProduct.get(l.product_name) ?? 0) + l.quantity);
    const d = new Date(l.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`;
    byMonth.set(key, (byMonth.get(key) ?? 0) + Number(l.unit_price) * l.quantity);
    if (l.location) {
      const s = locOrders.get(l.location) ?? new Set();
      s.add(l.order_id);
      locOrders.set(l.location, s);
    }
  });
  locOrders.forEach((s, k) => byLoc.set(k, s.size));
  const top = [...byProduct.entries()].sort((a, b) => b[1] - a[1])[0];
  const months = [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, total]) => {
    const [yy = 0, mm = 0] = k.split("-").map(Number);
    return { key: k, label: `${MONTHS[mm]!.slice(0, 3)} ${yy}`, longLabel: `${MONTHS[mm]} ${yy}`, total };
  });
  const bestMonth = [...months].sort((a, b) => b.total - a.total)[0];
  const ct = commissionTotals(valid);
  return {
    // Use the cent-exact subtotal so revenue − commission always equals earnings.
    revenue: ct.subtotal,
    commission: ct.commission,
    earnings: ct.earnings,
    orders,
    units,
    avgTicket: orders ? revenue / orders : 0,
    topProduct: top ? { name: top[0], units: top[1] } : null,
    months,
    bestMonth: bestMonth ?? null,
    locations: [...byLoc.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
  };
}

/** AYNI commission: 10% of product value only — shipping never enters the base. */
export const COMMISSION_RATE = 0.1;

/** Commission per order line, rounded to the cent (computed in integer cents). */
export function lineCommission(unitPrice: number, quantity: number) {
  const cents = Math.round(Number(unitPrice) * 100) * quantity;
  return Math.round(cents * COMMISSION_RATE) / 100;
}

/** Subtotal / commission / earnings for a set of lines (one artisan's lines). */
export function commissionTotals(lines: Pick<SaleLine, "unit_price" | "quantity">[]) {
  let subCents = 0, comCents = 0;
  lines.forEach((l) => {
    subCents += Math.round(Number(l.unit_price) * 100) * l.quantity;
    comCents += Math.round(lineCommission(l.unit_price, l.quantity) * 100);
  });
  return { subtotal: subCents / 100, commission: comCents / 100, earnings: (subCents - comCents) / 100 };
}
