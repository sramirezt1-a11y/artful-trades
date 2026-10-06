import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/auth-fields";
import { supabase } from "@/integrations/supabase/client";
import { addressSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

export type AddressValues = {
  label: string;
  department_code: string;
  province_code: string;
  district_code: string;
  address_line: string;
  address_number: string;
  postal_code: string;
  reference: string;
};

export type AddressPayload = {
  label: string | null;
  department_code: string;
  province_code: string;
  district_code: string;
  address_line: string;
  address_number: string | null;
  postal_code: string | null;
  reference: string | null;
};

export const emptyAddress: AddressValues = {
  label: "",
  department_code: "",
  province_code: "",
  district_code: "",
  address_line: "",
  address_number: "",
  postal_code: "",
  reference: "",
};

const selectCls =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function AddressForm({
  initial,
  onSubmit,
  onCancel,
  saving,
}: {
  initial: AddressValues;
  onSubmit: (v: AddressPayload) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [v, setV] = useState<AddressValues>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof AddressValues, string>>>({});

  const deps = useQuery({
    queryKey: ["ubigeo", "departments"],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from("ubigeo_departments").select("code,name").order("name");
      if (error) throw error;
      return data;
    },
  });
  const provs = useQuery({
    queryKey: ["ubigeo", "provinces", v.department_code],
    enabled: !!v.department_code,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ubigeo_provinces")
        .select("code,name")
        .eq("department_code", v.department_code)
        .order("name");
      if (error) throw error;
      return data;
    },
  });
  const dists = useQuery({
    queryKey: ["ubigeo", "districts", v.province_code],
    enabled: !!v.province_code,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ubigeo_districts")
        .select("code,name")
        .eq("province_code", v.province_code)
        .order("name");
      if (error) throw error;
      return data;
    },
  });

  const set = (k: keyof AddressValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((p) => ({ ...p, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = addressSchema.safeParse(v);
    if (!parsed.success) {
      const errs: typeof errors = {};
      parsed.error.issues.forEach((i) => {
        const k = i.path[0] as keyof AddressValues;
        errs[k] ??= i.message;
      });
      setErrors(errs);
      return;
    }
    setErrors({});
    onSubmit(parsed.data);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id="label" label="Nombre de la dirección (opcional)" error={errors.label}>
        <Input id="label" placeholder="Casa, Trabajo…" value={v.label} onChange={set("label")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="department" label="Departamento *" error={errors.department_code}>
          <select
            id="department"
            className={selectCls}
            value={v.department_code}
            onChange={(e) =>
              setV((p) => ({ ...p, department_code: e.target.value, province_code: "", district_code: "" }))
            }
          >
            <option value="">Selecciona</option>
            {deps.data?.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="province" label="Provincia *" error={errors.province_code}>
          <select
            id="province"
            className={selectCls}
            value={v.province_code}
            disabled={!v.department_code}
            onChange={(e) => setV((p) => ({ ...p, province_code: e.target.value, district_code: "" }))}
          >
            <option value="">{v.department_code ? "Selecciona" : "Elige un departamento"}</option>
            {provs.data?.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="district" label="Distrito *" error={errors.district_code}>
          <select
            id="district"
            className={selectCls}
            value={v.district_code}
            disabled={!v.province_code}
            onChange={(e) => setV((p) => ({ ...p, district_code: e.target.value }))}
          >
            <option value="">{v.province_code ? "Selecciona" : "Elige una provincia"}</option>
            {dists.data?.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="address_line" label="Dirección / avenida / calle *" error={errors.address_line}>
        <Input id="address_line" placeholder="Av. España" value={v.address_line} onChange={set("address_line")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="address_number" label="Número / departamento (opcional)" error={errors.address_number}>
          <Input id="address_number" placeholder="123, Dpto. 402" value={v.address_number} onChange={set("address_number")} />
        </Field>
        <Field id="postal_code" label="Código postal (opcional)" error={errors.postal_code}>
          <Input
            id="postal_code"
            inputMode="numeric"
            maxLength={5}
            placeholder="13001"
            value={v.postal_code}
            onChange={(e) => setV((p) => ({ ...p, postal_code: e.target.value.replace(/\D/g, "").slice(0, 5) }))}
          />
        </Field>
      </div>
      <Field id="reference" label="Referencia (opcional)" error={errors.reference}>
        <Textarea id="reference" rows={2} placeholder="Frente al parque…" value={v.reference} onChange={set("reference")} />
      </Field>
      <div className={cn("flex justify-end gap-2 pt-2")}>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}
