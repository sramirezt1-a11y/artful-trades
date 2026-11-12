// Simulated-checkout validation. Only well-known public test card numbers are accepted,
// so real cards are rejected. Nothing here is ever sent to the server or stored.
export const DEMO_TEST_CARDS = ["4111111111111111", "5031755734530604", "4009175332806176"] as const;

const digits = (s: string) => s.replace(/\D/g, "");

export function validateDemoCard(c: { number: string; expiry: string; cvv: string; confirmed: boolean }, now = new Date()): string | null {
  if (!(DEMO_TEST_CARDS as readonly string[]).includes(digits(c.number))) return "Usa una tarjeta de prueba, por ejemplo 4111 1111 1111 1111";
  const m = /^(\d{2})\/(\d{2})$/.exec(c.expiry.trim());
  if (!m) return "Fecha de vencimiento inválida (MM/AA)";
  const mm = Number(m[1]), yy = 2000 + Number(m[2]);
  if (mm < 1 || mm > 12) return "Fecha de vencimiento inválida (MM/AA)";
  if (yy * 12 + mm < now.getFullYear() * 12 + now.getMonth() + 1) return "La tarjeta de prueba está vencida";
  if (!/^\d{3}$/.test(c.cvv)) return "El CVV debe tener 3 dígitos";
  if (!c.confirmed) return "Confirma que usas datos ficticios";
  return null;
}

export function validateDemoYape(y: { phone: string; code: string }): string | null {
  if (!/^9\d{8}$/.test(y.phone)) return "El celular debe tener 9 dígitos y empezar con 9";
  if (!/^\d{6}$/.test(y.code)) return "El código de verificación debe tener 6 dígitos";
  return null;
}
