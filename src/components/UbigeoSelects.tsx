import { useQuery } from "@tanstack/react-query";
import { Field } from "@/components/auth-fields";
import { supabase } from "@/integrations/supabase/client";

export type UbigeoValue = { department_code: string; province_code: string; district_code: string };

export const selectCls =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function useDepartments() {
  return useQuery({
    queryKey: ["ubigeo", "departments"],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from("ubigeo_departments").select("code,name").order("name");
      if (error) throw error;
      return data;
    },
  });
}
export function useProvinces(dep: string) {
  return useQuery({
    queryKey: ["ubigeo", "provinces", dep],
    enabled: !!dep,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ubigeo_provinces")
        .select("code,name")
        .eq("department_code", dep)
        .order("name");
      if (error) throw error;
      return data;
    },
  });
}
export function useDistricts(prov: string) {
  return useQuery({
    queryKey: ["ubigeo", "districts", prov],
    enabled: !!prov,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ubigeo_districts")
        .select("code,name")
        .eq("province_code", prov)
        .order("name");
      if (error) throw error;
      return data;
    },
  });
}

/** Cascading Departamento → Provincia → Distrito selects backed by the official UBIGEO tables. */
export function UbigeoSelects({
  value,
  onChange,
  errors = {},
  required = true,
  allLabel,
}: {
  value: UbigeoValue;
  onChange: (v: UbigeoValue) => void;
  errors?: Partial<Record<keyof UbigeoValue, string | undefined>>;
  required?: boolean;
  /** When set (filters), the empty option reads like "Todos". */
  allLabel?: string;
}) {
  const deps = useDepartments();
  const provs = useProvinces(value.department_code);
  const dists = useDistricts(value.province_code);
  const star = required ? " *" : "";
  return (
    <>
      <Field id="department" label={`Departamento${star}`} error={errors.department_code}>
        <select
          id="department"
          className={selectCls}
          value={value.department_code}
          onChange={(e) => onChange({ department_code: e.target.value, province_code: "", district_code: "" })}
        >
          <option value="">{allLabel ?? "Selecciona"}</option>
          {deps.data?.map((d) => (
            <option key={d.code} value={d.code}>
              {d.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="province" label={`Provincia${star}`} error={errors.province_code}>
        <select
          id="province"
          className={selectCls}
          value={value.province_code}
          disabled={!value.department_code}
          onChange={(e) => onChange({ ...value, province_code: e.target.value, district_code: "" })}
        >
          <option value="">{value.department_code ? (allLabel ?? "Selecciona") : "Elige un departamento"}</option>
          {provs.data?.map((d) => (
            <option key={d.code} value={d.code}>
              {d.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="district" label={`Distrito${star}`} error={errors.district_code}>
        <select
          id="district"
          className={selectCls}
          value={value.district_code}
          disabled={!value.province_code}
          onChange={(e) => onChange({ ...value, district_code: e.target.value })}
        >
          <option value="">{value.province_code ? (allLabel ?? "Selecciona") : "Elige una provincia"}</option>
          {dists.data?.map((d) => (
            <option key={d.code} value={d.code}>
              {d.name}
            </option>
          ))}
        </select>
      </Field>
    </>
  );
}
