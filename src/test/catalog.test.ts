import { describe, expect, it } from "vitest";
import { formatPEN, MATERIALS, MATERIAL_GROUPS, productState } from "@/lib/catalog";

describe("estado del producto", () => {
  it("borrador siempre es Borrador", () => {
    expect(productState("draft", 5)).toBe("draft");
  });
  it("publicado sin stock es Agotado", () => {
    expect(productState("published", 0)).toBe("soldout");
  });
  it("publicado con stock es Publicado", () => {
    expect(productState("published", 2)).toBe("published");
  });
});

describe("precio en soles", () => {
  it("usa el símbolo S/ con 2 decimales", () => {
    expect(formatPEN(180.5)).toBe("S/ 180.50");
  });
});

const ACORDADOS = [
  "Alpaca", "Lana de oveja", "Algodón", "Fibra vegetal", "Arcilla / cerámica", "Madera", "Cuero", "Plata",
  "Cobre", "Bronce", "Piedra natural", "Piedra de Huamanga", "Totora", "Paja / fibras naturales", "Junco",
  "Mate / calabaza", "Semillas", "Yeso / pasta", "Tela", "Hilo / fibras textiles", "Metal", "Vidrio", "Otros",
];

describe("lista de materiales", () => {
  it("ofrece las 23 opciones acordadas, sin duplicados", () => {
    expect([...MATERIALS].sort()).toEqual([...ACORDADOS].sort());
    expect(MATERIALS.length).toBe(23);
    expect(new Set(MATERIALS).size).toBe(23);
  });
  it("los grupos contienen exactamente la misma lista, cada uno con su título", () => {
    expect(MATERIAL_GROUPS.flatMap((g) => [...g.items])).toEqual([...MATERIALS]);
    expect(MATERIAL_GROUPS.every((g) => g.label.length > 0 && g.items.length > 0)).toBe(true);
  });
});

describe("orden del catálogo por disponibilidad", () => {
  it("muestra primero los productos con stock y deja los agotados al final sin alterar el orden previo", async () => {
    const { availableFirst } = await import("@/lib/catalog");
    const items = [
      { id: "a", stock: 0 },
      { id: "b", stock: 3 },
      { id: "c", stock: 0 },
      { id: "d", stock: 1 },
    ];
    expect(availableFirst(items).map((p) => p.id)).toEqual(["b", "d", "a", "c"]);
  });
});
