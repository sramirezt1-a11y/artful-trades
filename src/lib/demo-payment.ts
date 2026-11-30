// Simulated-checkout validation: format-only checks on fictitious data.
// Nothing here is ever sent to the server or stored.
const digits = (s: string) => s.replace(/\D/g, "");

export type DemoCardInput = { number: string; expiry: string; cvv: string; confirmed: boolean };
export type DemoCardErrors = Partial<Record<"number" | "expiry" | "cvv" | "confirmed", string>>;

export function demoCardErrors(c: DemoCardInput, now = new Date()): DemoCardErrors {
  const e: DemoCardErrors = {};
  if (!/^\d{16}$/.test(digits(c.number))) e.number = "El número de tarjeta debe tener 16 dígitos";
  const m = /^(\d{2})\/(\d{2})$/.exec(c.expiry.trim());
  const mm = m ? Number(m[1]) : 0;
  if (!m || mm < 1 || mm > 12) e.expiry = "Fecha inválida: usa MM/AA con un mes del 01 al 12";
  else if ((2000 + Number(m[2])) * 12 + mm < now.getFullYear() * 12 + now.getMonth() + 1) e.expiry = "La fecha de vencimiento debe ser futura";
  if (!/^\d{3}$/.test(c.cvv)) e.cvv = "El CVV debe tener 3 dígitos";
  if (!c.confirmed) e.confirmed = "Confirma que usas datos ficticios";
  return e;
}

export function validateDemoCard(c: DemoCardInput, now = new Date()): string | null {
  return Object.values(demoCardErrors(c, now))[0] ?? null;
}

export function validateDemoYape(y: { phone: string; code: string }): string | null {
  if (!/^9\d{8}$/.test(y.phone)) return "El celular debe tener 9 dígitos y empezar con 9";
  if (!/^\d{6}$/.test(y.code)) return "El código de verificación debe tener 6 dígitos";
  return null;
}
