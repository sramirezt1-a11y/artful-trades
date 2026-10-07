import { describe, expect, it } from "vitest";
import { fullPhone, passwordSchema, phoneSchema } from "@/lib/validation";

describe("teléfono +51", () => {
  it("acepta exactamente 9 dígitos", () => {
    expect(phoneSchema.safeParse("987654321").success).toBe(true);
  });
  it("rechaza 8 o 10 dígitos y letras", () => {
    expect(phoneSchema.safeParse("98765432").success).toBe(false);
    expect(phoneSchema.safeParse("9876543210").success).toBe(false);
    expect(phoneSchema.safeParse("98765432a").success).toBe(false);
  });
  it("guarda con prefijo +51", () => {
    expect(fullPhone("987654321")).toBe("+51987654321");
  });
});

describe("contraseña estricta", () => {
  it("acepta una contraseña que cumple todo", () => {
    expect(passwordSchema.safeParse("Ayni1!").success).toBe(true);
  });
  it("rechaza menos de 6 caracteres", () => {
    expect(passwordSchema.safeParse("Ay1!").success).toBe(false);
  });
  it("exige mayúscula", () => {
    expect(passwordSchema.safeParse("ayni12!").success).toBe(false);
  });
  it("exige minúscula", () => {
    expect(passwordSchema.safeParse("AYNI12!").success).toBe(false);
  });
  it("exige número", () => {
    expect(passwordSchema.safeParse("Ayniii!").success).toBe(false);
  });
  it("exige carácter especial", () => {
    expect(passwordSchema.safeParse("Ayni123").success).toBe(false);
  });
});

import { addressSchema, postalCodeSchema } from "@/lib/validation";

describe("dirección", () => {
  const ok = {
    label: "Casa",
    department_code: "13",
    province_code: "1301",
    district_code: "130101",
    address_line: "Av. España 123",
    address_number: "",
    postal_code: "",
    reference: "",
  };
  it("código postal: vacío o exactamente 5 números", () => {
    expect(postalCodeSchema.safeParse("").success).toBe(true);
    expect(postalCodeSchema.safeParse("13001").success).toBe(true);
    expect(postalCodeSchema.safeParse("1300").success).toBe(false);
    expect(postalCodeSchema.safeParse("13a01").success).toBe(false);
  });
  it("acepta La Libertad → Trujillo → Trujillo", () => {
    expect(addressSchema.safeParse(ok).success).toBe(true);
  });
  it("rechaza provincia de otro departamento", () => {
    expect(addressSchema.safeParse({ ...ok, province_code: "1501", district_code: "150101" }).success).toBe(false);
  });
  it("rechaza distrito de otra provincia", () => {
    expect(addressSchema.safeParse({ ...ok, district_code: "130201" }).success).toBe(false);
  });
});

import { productSchema, workshopSchema } from "@/lib/validation";

describe("producto", () => {
  const ok = {
    name: "Manta de alpaca", description: "Tejida a mano en telar de cintura.", category_id: "1", subcategory_id: "1",
    price: "180.50", stock: "3", materials: ["Alpaca"], technique: "", dimensions: "", weight_kg: "",
  };
  it("acepta precio en soles con 2 decimales y stock 0", () => {
    expect(productSchema.safeParse({ ...ok, stock: "0" }).success).toBe(true);
  });
  it("rechaza precio 0, negativo o con 3 decimales", () => {
    expect(productSchema.safeParse({ ...ok, price: "0" }).success).toBe(false);
    expect(productSchema.safeParse({ ...ok, price: "-5" }).success).toBe(false);
    expect(productSchema.safeParse({ ...ok, price: "10.555" }).success).toBe(false);
  });
  it("rechaza stock negativo o decimal", () => {
    expect(productSchema.safeParse({ ...ok, stock: "-1" }).success).toBe(false);
    expect(productSchema.safeParse({ ...ok, stock: "1.5" }).success).toBe(false);
  });
});

describe("ubicación del taller", () => {
  const ok = {
    workshop_name: "Taller Ayllu", bio: "Tejidos de alpaca hechos a mano en Cusco.", department_code: "08",
    province_code: "0801", district_code: "080101", address_line: "Calle Plateros 340", address_number: "", postal_code: "", reference: "",
  };
  it("acepta Cusco → Cusco → Cusco", () => {
    expect(workshopSchema.safeParse(ok).success).toBe(true);
  });
  it("rechaza distrito de otra provincia", () => {
    expect(workshopSchema.safeParse({ ...ok, district_code: "081301" }).success).toBe(false);
  });
});

import { productSchema as ps } from "@/lib/validation";
describe("talla de producto", () => {
  const base = { name: "Chompa", description: "Chompa tejida a mano", category_id: "1", subcategory_id: "1", price: "100", stock: "1", materials: ["Alpaca"], technique: "", dimensions: "", weight_kg: "" };
  it("es opcional (vacío = sin talla)", () => expect(ps.parse({ ...base, size: "" }).size).toBeNull());
  it("acepta M y 38", () => { expect(ps.parse({ ...base, size: "M" }).size).toBe("M"); expect(ps.parse({ ...base, size: "38" }).size).toBe("38"); });
  it("rechaza tallas fuera de la lista", () => expect(ps.safeParse({ ...base, size: "46" }).success).toBe(false));
});

describe("material de producto", () => {
  const base = { name: "Manto", description: "Tejido a mano en los Andes.", category_id: "1", subcategory_id: "1", price: "120", stock: "2", technique: "", dimensions: "", weight_kg: "" };
  it("acepta combinar Tela + Hilo / fibras textiles + Metal", () => expect(ps.parse({ ...base, materials: ["Tela", "Hilo / fibras textiles", "Metal"] }).materials).toEqual(["Tela", "Hilo / fibras textiles", "Metal"]));
  it("rechaza un material fuera de la lista", () => expect(ps.safeParse({ ...base, materials: ["Tela", "Acero"] }).success).toBe(false));
  it("exige al menos un material", () => expect(ps.safeParse({ ...base, materials: [] }).success).toBe(false));
  it("rechaza materiales repetidos", () => expect(ps.safeParse({ ...base, materials: ["Tela", "Tela"] }).success).toBe(false));
});
