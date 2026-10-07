import { Plus, X } from "lucide-react";
import { useState } from "react";
import { selectCls } from "@/components/UbigeoSelects";
import { MATERIAL_GROUPS, MAX_MATERIALS } from "@/lib/materials";

/** Free multi-select of materials: chips with X plus a grouped "+ Agregar material" picker. */
export function MaterialPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [adding, setAdding] = useState(value.length === 0);
  const full = value.length >= MAX_MATERIALS;

  function add(m: string) {
    if (!m || value.includes(m)) return;
    onChange([...value, m]);
    setAdding(false);
  }

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Materiales seleccionados">
          {value.map((m) => (
            <li key={m} className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 py-1 pl-3 pr-1 text-sm text-earth">
              {m}
              <button
                type="button"
                aria-label={`Quitar ${m}`}
                className="rounded-full p-0.5 text-muted-foreground hover:bg-primary/20 hover:text-primary"
                onClick={() => onChange(value.filter((x) => x !== m))}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (adding || value.length === 0) ? (
        <select id="material" className={selectCls} value="" onChange={(e) => add(e.target.value)}>
          <option value="">{value.length ? "Elige otro material" : "Selecciona un material"}</option>
          {MATERIAL_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.items.map((m) => (
                <option key={m} value={m} disabled={value.includes(m)}>
                  {m}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      ) : (
        !full && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            <Plus className="h-4 w-4" /> Agregar material
          </button>
        )
      )}
    </div>
  );
}
