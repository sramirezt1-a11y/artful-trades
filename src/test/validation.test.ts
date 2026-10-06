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
