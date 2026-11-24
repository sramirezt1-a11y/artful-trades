import { describe, expect, it } from "vitest";
import { welcomePayload, welcomeRetryDelayMinutes, welcomeWebhookTarget } from "@/lib/welcome";

describe("bienvenida Make", () => {
  it("solo acepta nombre y correo", () => {
    expect(welcomePayload.safeParse({ nombre: "Ana", correo: "a@b.pe" }).success).toBe(true);
    expect(welcomePayload.safeParse({ nombre: "Ana", correo: "a@b.pe", password: "x" }).success).toBe(false);
  });
  it("reintenta con espera creciente hasta 60 minutos", () => {
    expect(welcomeRetryDelayMinutes(1)).toBe(1);
    expect(welcomeRetryDelayMinutes(3)).toBe(4);
    expect(welcomeRetryDelayMinutes(15)).toBe(60);
  });
  it("solo envía a webhooks HTTPS de Make", () => {
    expect(welcomeWebhookTarget("https://hook.us2.make.com/abc")).not.toBeNull();
    expect(welcomeWebhookTarget("http://hook.us2.make.com/abc")).toBeNull();
    expect(welcomeWebhookTarget("https://evil.com/abc")).toBeNull();
  });
});
