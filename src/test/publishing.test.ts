import { describe, expect, it } from "vitest";
import { canPublishProduct, publishErrorMessage, PUBLISH_REQUIRES_VERIFICATION } from "@/lib/publishing";

describe("product publication rule", () => {
  it("lets only verified workshops publish", () => {
    expect(canPublishProduct("verified")).toBe(true);
    for (const status of ["pending", "incomplete", "rejected", null, undefined]) {
      expect(canPublishProduct(status)).toBe(false);
      expect(canPublishProduct(status, "draft")).toBe(false);
    }
  });

  it("keeps an already published product editable", () => {
    expect(canPublishProduct("pending", "published")).toBe(true);
  });

  it("explains the backend rejection in plain words", () => {
    expect(publishErrorMessage({ message: PUBLISH_REQUIRES_VERIFICATION }, "x")).toContain("aún no está verificado");
    expect(publishErrorMessage(new Error("otro"), "No se pudo guardar")).toBe("No se pudo guardar");
  });
});
