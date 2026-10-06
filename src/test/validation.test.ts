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
