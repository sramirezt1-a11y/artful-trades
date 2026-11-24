import { z } from "zod";

// Only name and email ever leave AYNI — never passwords or tokens.
export const welcomePayload = z.object({ nombre: z.string().trim().min(1), correo: z.string().trim().email() }).strict();

// Backoff between retries when Make does not confirm: 1, 2, 4… minutes, capped at 60.
export function welcomeRetryDelayMinutes(attempts: number): number {
  return Math.min(60, 2 ** Math.max(0, attempts - 1));
}
export const WELCOME_MAX_ATTEMPTS = 20;

export function welcomeWebhookTarget(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /^hook\.[a-z0-9-]+\.make\.com$/.test(url.hostname)
      && !url.username && !url.password && !url.port && !url.hash && url.pathname.length > 1 ? url : null;
  } catch { return null; }
}
