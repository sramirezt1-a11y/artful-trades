import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useMyWorkshop } from "@/lib/artisan";
import { pickupSettingsSchema, WEEKDAYS, type PickupSettings as Settings } from "@/lib/pickup";
import { canEditWorkshop } from "@/lib/workshop-permissions";
import { supabase } from "@/integrations/supabase/client";

export function PickupSettings() {
  const { user, roles } = useAuth();
  const { data: workshop } = useMyWorkshop();
  const qc = useQueryClient();
  const [v, setV] = useState<Settings | null>(null);
  useEffect(() => { if (workshop) setV({ pickup_enabled: workshop.pickup_enabled, pickup_days: workshop.pickup_days, pickup_open: workshop.pickup_open, pickup_close: workshop.pickup_close, pickup_preparation_hours: Number(workshop.pickup_preparation_hours) }); }, [workshop]);
  const save = useMutation({ mutationFn: async () => {
    if (!user || !canEditWorkshop(user.id, workshop?.user_id, roles)) throw new Error("No puedes editar este taller");
    const payload = pickupSettingsSchema.parse(v);
    const { error } = await supabase.from("artisan_workshops").update(payload).eq("user_id", user.id).select("user_id").single();
    if (error) throw new Error(error.message);
  }, onSuccess: () => { toast.success("Horarios de recojo guardados"); qc.invalidateQueries({ queryKey: ["workshop", user?.id] }); qc.invalidateQueries({ queryKey: ["pickup-workshops"] }); qc.invalidateQueries({ queryKey: ["public-artisan", user?.id] }); }, onError: (e) => toast.error(e.message) });
  if (!v) return null;
  return <details className="border-t border-border py-5"><summary className="cursor-pointer font-display text-2xl font-semibold text-earth">Recojo en taller</summary><form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
    <label className="flex items-center gap-3"><Switch checked={v.pickup_enabled} onCheckedChange={(pickup_enabled) => setV({ ...v, pickup_enabled })} />Permitir recojo presencial</label>
    <fieldset disabled={!v.pickup_enabled} className="space-y-4 disabled:opacity-60"><legend className="mb-3 text-sm font-semibold">Días de atención</legend><div className="flex flex-wrap gap-4">{WEEKDAYS.map((d, i) => <label key={d} className="flex items-center gap-2 text-sm"><Checkbox checked={v.pickup_days.includes(i)} onCheckedChange={(checked) => setV({ ...v, pickup_days: checked ? [...v.pickup_days, i] : v.pickup_days.filter((x) => x !== i) })} />{d}</label>)}</div>
    <div className="grid gap-4 sm:grid-cols-3"><label className="text-sm">Apertura<Input type="time" value={v.pickup_open} onChange={(e) => setV({ ...v, pickup_open: e.target.value })} /></label><label className="text-sm">Cierre<Input type="time" value={v.pickup_close} onChange={(e) => setV({ ...v, pickup_close: e.target.value })} /></label><label className="text-sm">Preparación mínima (horas)<Input type="number" min={0} max={8760} step="0.5" value={v.pickup_preparation_hours} onChange={(e) => setV({ ...v, pickup_preparation_hours: Number(e.target.value) })} /></label></div><p className="text-xs text-muted-foreground">Hora de Perú. La dirección exacta se comparte únicamente con el comprador de un recojo.</p></fieldset>
    <Button disabled={save.isPending}>{save.isPending ? "Guardando…" : "Guardar recojo"}</Button>
  </form></details>;
}
