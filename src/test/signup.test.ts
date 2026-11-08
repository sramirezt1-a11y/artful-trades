import { describe, expect, it } from "vitest";
import { signupCompletion } from "@/lib/signup";

describe("signup completion", () => {
  it("sends new buyers to the catalog with the requested welcome", () => {
    expect(signupCompletion("buyer")).toEqual({
      to: "/catalogo",
      message: "¡Bienvenido a AYNI! Explora artesanías únicas y descubre sus historias",
    });
  });

  it("keeps the artisan destination and welcome unchanged", () => {
    expect(signupCompletion("artisan")).toEqual({
      to: "/artesano",
      message: "¡Bienvenido a AYNI!",
    });
  });
});