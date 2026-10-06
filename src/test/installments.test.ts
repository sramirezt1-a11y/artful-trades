import { describe, expect, it } from "vitest";
import { DEMO_INSTALLMENTS, installmentLabel, installmentPlan, installmentSum } from "@/lib/installments";

describe("cuotas en demostración", () => {
  it("una cuota es el total completo", () => {
    const p = installmentPlan(68, 1);
    expect(p.amount).toBe(68);
    expect(p.lastAmount).toBe(68);
    expect(installmentLabel(p)).toBe("1 cuota de S/ 68.00");
  });

  it("dos cuotas de S/ 34.00", () => {
    const p = installmentPlan(68, 2);
    expect(installmentLabel(p)).toBe("2 cuotas de S/ 34.00");
    expect(p.adjusted).toBe(false);
  });

  it("tres cuotas de S/ 22.67 con la última ajustada", () => {
    const p = installmentPlan(68, 3);
    expect(installmentLabel(p)).toBe("3 cuotas de S/ 22.67");
    expect(p.lastAmount).toBe(22.66);
    expect(p.adjusted).toBe(true);
    expect(installmentSum(p)).toBe(68);
  });

  it("seis cuotas de S/ 11.33", () => {
    const p = installmentPlan(68, 6);
    expect(installmentLabel(p)).toBe("6 cuotas de S/ 11.33");
    expect(installmentSum(p)).toBe(68);
  });

  it("doce cuotas de S/ 5.67", () => {
    const p = installmentPlan(68, 12);
    expect(installmentLabel(p)).toBe("12 cuotas de S/ 5.67");
    expect(installmentSum(p)).toBe(68);
  });

  it("la suma de las cuotas siempre coincide con el total", () => {
    for (const total of [0, 0.6, 5, 12.35, 68, 180.5, 378, 999.99]) {
      for (const n of DEMO_INSTALLMENTS) {
        const p = installmentPlan(total, n);
        expect(installmentSum(p)).toBe(Number(total.toFixed(2)));
        expect(p.lastAmount).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("un número de cuotas inválido se toma como una sola cuota", () => {
    expect(installmentPlan(68, 0).count).toBe(1);
    expect(installmentPlan(68, -3).count).toBe(1);
    expect(installmentPlan(68, 2.5).count).toBe(1);
  });
});
