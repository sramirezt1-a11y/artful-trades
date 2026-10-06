import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/auth-fields";
import { UbigeoSelects } from "@/components/UbigeoSelects";
import { addressSchema } from "@/lib/validation";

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
        <UbigeoSelects value={v} errors={errors} onChange={(u) => setV((p) => ({ ...p, ...u }))} />
      </div>
      <LocationDetailFields v={v} setV={setV} errors={errors} />
      <div className="flex justify-end gap-2 pt-2">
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

type DetailValues = { address_line: string; address_number: string; postal_code: string; reference: string };

/** Street, number, postal code and reference fields shared by buyer addresses and workshop location. */
export function LocationDetailFields<T extends DetailValues>({
  v,
  setV,
  errors,
  streetLabel = "Dirección / avenida / calle *",
}: {
  v: T;
  setV: React.Dispatch<React.SetStateAction<T>>;
  errors: Partial<Record<keyof DetailValues, string | undefined>>;
  streetLabel?: string;
}) {
  return (
    <>
      <Field id="address_line" label={streetLabel} error={errors.address_line}>
        <Input
          id="address_line"
          placeholder="Av. España"
          value={v.address_line}
          onChange={(e) => setV((p) => ({ ...p, address_line: e.target.value }))}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="address_number" label="Número / departamento (opcional)" error={errors.address_number}>
          <Input
            id="address_number"
            placeholder="123, Dpto. 402"
            value={v.address_number}
            onChange={(e) => setV((p) => ({ ...p, address_number: e.target.value }))}
          />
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
        <Textarea
          id="reference"
          rows={2}
          placeholder="Frente al parque…"
          value={v.reference}
          onChange={(e) => setV((p) => ({ ...p, reference: e.target.value }))}
        />
      </Field>
    </>
  );
}
