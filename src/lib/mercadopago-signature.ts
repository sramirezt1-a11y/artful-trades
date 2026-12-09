/**
 * Verifies the `x-signature` header Mercado Pago sends with each notification
 * (HMAC-SHA256 of `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`).
 * Pure and runtime-agnostic (Web Crypto) so the webhook can reject unsigned calls
 * before using the access token.
 */
const MAX_AGE_MS = 10 * 60 * 1000;

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyMercadoPagoSignature(input: {
  secret: string | undefined;
  signatureHeader: string | null;
  requestId: string | null;
  dataId: string;
  now?: number;
}): Promise<boolean> {
  const { secret, signatureHeader, requestId, dataId } = input;
  if (!secret || !signatureHeader || !dataId) return false;
  const parts = new Map<string, string>();
  for (const part of signatureHeader.split(",")) {
    const index = part.indexOf("=");
    if (index > 0) parts.set(part.slice(0, index).trim(), part.slice(index + 1).trim());
  }
  const ts = parts.get("ts");
  const v1 = parts.get("v1");
  if (!ts || !v1 || !/^\d{1,16}$/.test(ts) || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  // Mercado Pago sends ts in milliseconds; tolerate seconds too.
  const sentAt = ts.length <= 10 ? Number(ts) * 1000 : Number(ts);
  if (Math.abs((input.now ?? Date.now()) - sentAt) > MAX_AGE_MS) return false;
  let manifest = `id:${dataId.toLowerCase()};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(manifest)));
  const expected = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return sameText(expected, v1.toLowerCase());
}
