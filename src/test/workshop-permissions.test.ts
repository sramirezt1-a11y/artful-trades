import { describe, expect, it } from "vitest";
import { canEditWorkshop } from "@/lib/workshop-permissions";

describe("edición del taller", () => {
  it("permite al artesano propietario", () => {
    expect(canEditWorkshop("owner", "owner", ["artisan"])).toBe(true);
  });
  it("rechaza a otro artesano", () => {
    expect(canEditWorkshop("other", "owner", ["artisan"])).toBe(false);
  });
  it("rechaza compradores y visitantes", () => {
    expect(canEditWorkshop("owner", "owner", ["buyer"])).toBe(false);
    expect(canEditWorkshop(undefined, "owner", [])).toBe(false);
  });
});