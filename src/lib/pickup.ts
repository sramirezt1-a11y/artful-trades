import { z } from "zod";

export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const pickupSettingsSchema = z.object({
  pickup_enabled: z.boolean(),
  pickup_days: z.array(z.number().int().min(0).max(6)).max(7),
  pickup_open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  pickup_close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  pickup_preparation_hours: z.number().finite().min(0).max(8760),
}).superRefine((v, ctx) => {
  if (v.pickup_enabled && (!v.pickup_days.length || v.pickup_open >= v.pickup_close))
    ctx.addIssue({ code: "custom", message: "Elige días de atención y una hora de cierre posterior a la apertura." });
});
export type PickupSettings = z.infer<typeof pickupSettingsSchema>;
export type FulfillmentChoice = { artisan_id: string; method: "delivery" | "pickup"; pickup_at: string | null };
export const PICKUP_STEPS = ["paid", "received", "preparing", "ready", "delivered"];
export const DELIVERY_STEPS = ["paid", "received", "preparing", "ready", "shipped", "in_transit", "delivered"];
export function fulfillmentNext(status: string, method: string) {
  const steps = method === "pickup" ? PICKUP_STEPS : DELIVERY_STEPS;
  const i = steps.indexOf(status);
  // Pickup must be marked ready before handing it over.
  return i < 0 ? [] : method === "pickup" ? steps.slice(i + 1, i + 2) : steps.slice(i + 1);
}
export function fulfillmentLabel(status: string, method: string) {
  return status === "ready" && method === "pickup" ? "Listo para recoger" : null;
}
export function limaDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const p = (type: string) => parts.find((x) => x.type === type)?.value ?? "";
  return `${p("year")}-${p("month")}-${p("day")}`;
}
export function validPickup(settings: PickupSettings, instant: string, now = new Date()) {
  const d = new Date(instant);
  if (!settings.pickup_enabled || !Number.isFinite(d.getTime()) || d.getTime() <= now.getTime() || d.getTime() < now.getTime() + settings.pickup_preparation_hours * 3600000) return false;
  const local = new Date(d.getTime() - 5 * 3600000);
  const time = `${String(local.getUTCHours()).padStart(2, "0")}:${String(local.getUTCMinutes()).padStart(2, "0")}`;
  return settings.pickup_days.includes(local.getUTCDay()) && time >= settings.pickup_open && time <= settings.pickup_close;
}
export function pickupSlots(settings: PickupSettings, day: string, now = new Date()) {
  const slots: string[] = [];
  const minutes = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
  for (let m = minutes(settings.pickup_open); m <= minutes(settings.pickup_close); m += 30) {
    const time = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const instant = `${day}T${time}:00-05:00`;
    if (validPickup(settings, instant, now)) slots.push(instant);
  }
  return slots;
}
export const formatPickup = (instant: string) => new Date(instant).toLocaleString("es-PE", { timeZone: "America/Lima", dateStyle: "medium", timeStyle: "short" });