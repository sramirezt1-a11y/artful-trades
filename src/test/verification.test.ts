import { describe, expect, it } from "vitest";
import { canReviewWorkshop, registrationRequirements } from "@/lib/verification";

describe("workshop review permissions", () => {
  it("allows an authorized administrator to review another artisan", () => {
    expect(canReviewWorkshop(["admin"], "team", "artisan")).toBe(true);
  });
  it("does not allow an artisan or buyer to review workshops", () => {
    expect(canReviewWorkshop(["artisan"], "artisan", "other")).toBe(false);
    expect(canReviewWorkshop(["buyer"], "buyer", "artisan")).toBe(false);
    expect(canReviewWorkshop([], "visitor", "artisan")).toBe(false);
  });
  it("never permits self-verification, including an admin artisan", () => {
    expect(canReviewWorkshop(["artisan", "admin"], "artisan", "artisan")).toBe(false);
  });
});

const completeWorkshop = {
  workshop_name: "Taller", bio: "Artesanía elaborada a mano con técnicas tradicionales.",
  department_code: "15", province_code: "1501", district_code: "150101", address_line: "Calle del taller",
  address_number: null, postal_code: null, reference: null,
  profile: { full_name: "Artesana", email: "artisan@example.com", phone: "+51999999999" },
};

describe("required registration fields", () => {
  it("accepts a complete registration without optional photos or stories", () => {
    expect(registrationRequirements(completeWorkshop).every((r) => r.complete)).toBe(true);
  });
  it("marks missing workshop description and location as incomplete", () => {
    const requirements = registrationRequirements({ ...completeWorkshop, bio: "", district_code: null });
    expect(requirements.find((r) => r.label === "Descripción del taller")?.complete).toBe(false);
    expect(requirements.find((r) => r.label === "Distrito")?.complete).toBe(false);
  });
  it("requires artisan contact fields", () => {
    const requirements = registrationRequirements({ ...completeWorkshop, profile: null });
    expect(requirements.filter((r) => !r.complete).map((r) => r.label)).toEqual(["Nombre del artesano", "Correo electrónico", "Teléfono"]);
  });
  it("rejects mismatched province and district codes", () => {
    expect(registrationRequirements({ ...completeWorkshop, province_code: "0801" }).every((r) => r.complete)).toBe(false);
  });
});