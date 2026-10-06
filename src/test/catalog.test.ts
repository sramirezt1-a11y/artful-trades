import { describe, expect, it } from "vitest";
import { formatPEN, productState } from "@/lib/catalog";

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
