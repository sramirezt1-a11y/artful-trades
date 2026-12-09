import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyMercadoPagoSignature } from "@/lib/mercadopago-signature";

const secret = "test-webhook-secret";
const now = 1_800_000_000_000;
const sign = (id: string, requestId: string, ts: string, key = secret) =>
  `ts=${ts},v1=${createHmac("sha256", key).update(`id:${id};request-id:${requestId};ts:${ts};`).digest("hex")}`;

describe("Mercado Pago webhook signature", () => {
  const base = { secret, requestId: "req-1", dataId: "12345", now };

  it("accepts a notification signed with the webhook secret", async () => {
    expect(await verifyMercadoPagoSignature({ ...base, signatureHeader: sign("12345", "req-1", String(now)) })).toBe(true);
  });

  it("rejects missing, forged, replayed or mismatched notifications", async () => {
    expect(await verifyMercadoPagoSignature({ ...base, signatureHeader: null })).toBe(false);
    expect(await verifyMercadoPagoSignature({ ...base, signatureHeader: sign("12345", "req-1", String(now), "other") })).toBe(false);
    expect(await verifyMercadoPagoSignature({ ...base, dataId: "99999", signatureHeader: sign("12345", "req-1", String(now)) })).toBe(false);
    expect(await verifyMercadoPagoSignature({ ...base, signatureHeader: sign("12345", "req-1", String(now - 3_600_000)) })).toBe(false);
    expect(await verifyMercadoPagoSignature({ ...base, secret: undefined, signatureHeader: sign("12345", "req-1", String(now)) })).toBe(false);
  });
});
