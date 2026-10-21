import { useQuery } from "@tanstack/react-query";
import { CalendarIcon } from "lucide-react";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { formatPickup, limaDate, pickupSlots, WEEKDAYS, type FulfillmentChoice, type PickupSettings } from "@/lib/pickup";
export function usePickupWorkshops(ids: string[]) {
  return useQuery({ queryKey: ["pickup-workshops", ids.join(",")], enabled: ids.length > 0, queryFn: async () => {
    const { data, error } = await supabase.from("public_artisans").select("artisan_id, workshop_name, district_name, province_name, department_name, pickup_enabled, pickup_days, pickup_open, pickup_close, pickup_preparation_hours").in("artisan_id", ids);
    if (error) throw error;
    return data;
  } });
}
type Workshop = NonNullable<ReturnType<typeof usePickupWorkshops>["data"]>[number];
export function CheckoutFulfillment({ workshops, choices, onChange, disabled }: { workshops: Workshop[]; choices: FulfillmentChoice[]; onChange: (choice: FulfillmentChoice) => void; disabled: boolean }) {
  return <div className="mb-5 space-y-5">{workshops.map((w) => {
    if (!w.artisan_id) return null;
    const id = w.artisan_id;
    const choice = choices.find((c) => c.artisan_id === id);
    const settings: PickupSettings = { pickup_enabled: !!w.pickup_enabled, pickup_days: w.pickup_days ?? [], pickup_open: w.pickup_open ?? "10:00", pickup_close: w.pickup_close ?? "18:00", pickup_preparation_hours: Number(w.pickup_preparation_hours ?? 0) };
    const day = choice?.pickup_at ? limaDate(new Date(choice.pickup_at)) : "";
    const selected = day ? new Date(`${day}T12:00:00`) : undefined;
    const slots = day ? pickupSlots(settings, day) : [];
    return <div key={id} className="space-y-3 border-b border-border pb-5"><p className="font-semibold text-earth">{w.workshop_name}</p><div className="flex flex-wrap gap-2"><Button type="button" variant={choice?.method === "pickup" ? "outline" : "default"} disabled={disabled} onClick={() => onChange({ artisan_id: id, method: "delivery", pickup_at: null })}>Envío a domicilio</Button>{w.pickup_enabled && <Button type="button" variant={choice?.method === "pickup" ? "default" : "outline"} disabled={disabled} onClick={() => onChange({ artisan_id: id, method: "pickup", pickup_at: null })}>Recojo en taller · S/ 0.00</Button>}</div>
    {choice?.method === "pickup" && <><p className="text-sm text-muted-foreground">{[w.district_name, w.province_name, w.department_name].filter(Boolean).join(", ")}<br />{settings.pickup_days.map((d) => WEEKDAYS[d]).join(", ")} · {settings.pickup_open}–{settings.pickup_close}<br />Preparación mínima: {settings.pickup_preparation_hours} horas · Hora de Perú</p><div className="flex flex-wrap gap-3"><Popover><PopoverTrigger asChild><Button variant="outline" disabled={disabled} aria-label={`Fecha de recojo ${w.workshop_name}`}><CalendarIcon className="mr-2 h-4 w-4" />{day || "Elegir fecha"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar locale={es} mode="single" selected={selected} className="pointer-events-auto" disabled={(d) => pickupSlots(settings, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`).length === 0} onSelect={(d) => { if (!d) return; const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; onChange({ artisan_id: id, method: "pickup", pickup_at: pickupSlots(settings, date)[0] ?? null }); }} /></PopoverContent></Popover><Select disabled={disabled || !day} value={choice.pickup_at ?? ""} onValueChange={(pickup_at) => onChange({ artisan_id: id, method: "pickup", pickup_at })}><SelectTrigger className="w-44" aria-label={`Hora de recojo ${w.workshop_name}`}><SelectValue placeholder="Elegir hora" /></SelectTrigger><SelectContent>{slots.map((s) => <SelectItem key={s} value={s}>{formatPickup(s).split(",").at(-1)}</SelectItem>)}</SelectContent></Select></div></>}
    </div>;
  })}</div>;
}
