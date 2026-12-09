import { ImagePlus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/auth-fields";
import { selectCls, UbigeoSelects } from "@/components/UbigeoSelects";
import { useMyWorkshop, locationText } from "@/lib/artisan";
import { MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { MaterialPicker } from "@/components/MaterialPicker";
import { PRODUCT_BUCKET, useCategories, useImageUrls } from "@/lib/catalog";
import { productSchema, SIZES } from "@/lib/validation";
import { canPublishProduct } from "@/lib/publishing";

export type ProductValues = {
  name: string;
  description: string;
  category_id: string;
  subcategory_id: string;
  price: string;
  stock: string;
  materials: string[];
  size: string;
  technique: string;
  dimensions: string;
  weight_kg: string;
  main_image_path: string;
  image_paths: string[];
  origin_uses_workshop: boolean;
  origin_department_code: string;
  origin_province_code: string;
  origin_district_code: string;
};

export const emptyProduct: ProductValues = {
  name: "",
  description: "",
  category_id: "",
  subcategory_id: "",
  price: "",
  stock: "",
  materials: [],
  size: "",
  technique: "",
  dimensions: "",
  weight_kg: "",
  main_image_path: "",
  image_paths: [],
  origin_uses_workshop: true,
  origin_department_code: "",
  origin_province_code: "",
  origin_district_code: "",
};

export type ProductPayload = ReturnType<typeof productSchema.parse> & {
  material: string;
  main_image_path: string;
  image_paths: string[];
  origin_uses_workshop: boolean;
  origin_department_code: string | null;
  origin_province_code: string | null;
  origin_district_code: string | null;
  status: "draft" | "published";
};

const MAX_EXTRA = 5;
const MAX_BYTES = 5 * 1024 * 1024;

export function ProductForm({
  initial,
  saving,
  onSubmit,
  onCancel,
  currentStatus,
}: {
  initial: ProductValues;
  currentStatus?: "draft" | "published";
  saving: boolean;
  onSubmit: (p: ProductPayload) => void;
  onCancel: () => void;
}) {
  const { user } = useAuth();
  const cats = useCategories();
  const ws = useMyWorkshop();
  const canPublish = ws.isLoading || canPublishProduct(ws.data?.verification_status, currentStatus);
  const wsLoc = locationText(ws.data as never);
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof ProductValues, string | undefined>>>({});
  const [uploading, setUploading] = useState(false);
  const urls = useImageUrls([v.main_image_path, ...v.image_paths]);

  const subs = cats.data?.find((c) => String(c.id) === v.category_id)?.subcategories ?? [];
  const set = (k: keyof ProductValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setV((p) => ({ ...p, [k]: e.target.value }));

  async function upload(file: File): Promise<string | null> {
    if (!file.type.startsWith("image/")) {
      setErrors((e) => ({ ...e, main_image_path: "Solo se permiten imágenes" }));
      return null;
    }
    if (file.size > MAX_BYTES) {
      setErrors((e) => ({ ...e, main_image_path: "Cada imagen debe pesar menos de 5 MB" }));
      return null;
    }
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${user!.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(PRODUCT_BUCKET).upload(path, file, { contentType: file.type });
    if (error) {
      setErrors((e) => ({ ...e, main_image_path: "No se pudo subir la imagen" }));
      return null;
    }
    return path;
  }

  async function onMain(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setUploading(true);
    const path = await upload(f);
    setUploading(false);
    if (path) {
      setErrors((x) => ({ ...x, main_image_path: undefined }));
      setV((p) => ({ ...p, main_image_path: path }));
    }
  }

  async function onExtra(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_EXTRA - v.image_paths.length);
    e.target.value = "";
    setUploading(true);
    const paths: string[] = [];
    for (const f of files) {
      const p = await upload(f);
      if (p) paths.push(p);
    }
    setUploading(false);
    setV((p) => ({ ...p, image_paths: [...p.image_paths, ...paths] }));
  }

  function submit(status: "draft" | "published") {
    const parsed = productSchema.safeParse(v);
    const errs: typeof errors = {};
    if (!parsed.success) {
      parsed.error.issues.forEach((i) => {
        const k = i.path[0] as keyof ProductValues;
        errs[k] ??= i.message;
      });
    }
    if (!v.main_image_path) errs.main_image_path = "Sube la imagen principal";
    if (!v.origin_uses_workshop) {
      if (!v.origin_department_code) errs.origin_department_code = "Selecciona un departamento";
      if (!v.origin_province_code) errs.origin_province_code = "Selecciona una provincia";
      if (!v.origin_district_code) errs.origin_district_code = "Selecciona un distrito";
    }
    setErrors(errs);
    if (Object.keys(errs).length || !parsed.success) return;
    const custom = !v.origin_uses_workshop;
    onSubmit({
      ...parsed.data,
      material: parsed.data.materials[0]!,
      main_image_path: v.main_image_path,
      image_paths: v.image_paths,
      origin_uses_workshop: v.origin_uses_workshop,
      origin_department_code: custom ? v.origin_department_code : null,
      origin_province_code: custom ? v.origin_province_code : null,
      origin_district_code: custom ? v.origin_district_code : null,
      status,
    });
  }

  return (
    <form onSubmit={(e) => e.preventDefault()} noValidate className="space-y-5 rounded-2xl border border-border bg-card p-6">
      <Field id="name" label="Nombre del producto *" error={errors.name}>
        <Input id="name" value={v.name} onChange={set("name")} placeholder="Manta de alpaca tejida a telar" />
      </Field>
      <Field id="description" label="Descripción *" error={errors.description}>
        <Textarea id="description" rows={4} value={v.description} onChange={set("description")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="category" label="Categoría *" error={errors.category_id}>
          <select
            id="category"
            className={selectCls}
            value={v.category_id}
            onChange={(e) => setV((p) => ({ ...p, category_id: e.target.value, subcategory_id: "" }))}
          >
            <option value="">Selecciona</option>
            {cats.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="subcategory" label="Subcategoría *" error={errors.subcategory_id}>
          <select id="subcategory" className={selectCls} value={v.subcategory_id} disabled={!v.category_id} onChange={set("subcategory_id")}>
            <option value="">{v.category_id ? "Selecciona" : "Elige una categoría"}</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="price" label="Precio en S/ *" error={errors.price}>
          <div className="flex">
            <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm font-medium text-muted-foreground">
              S/
            </span>
            <Input id="price" inputMode="decimal" className="rounded-l-none" value={v.price} onChange={set("price")} placeholder="0.00" />
          </div>
        </Field>
        <Field id="stock" label="Stock *" error={errors.stock}>
          <Input id="stock" inputMode="numeric" value={v.stock} onChange={set("stock")} placeholder="0" />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="material" label="Material *" error={errors.materials}>
          <MaterialPicker value={v.materials} onChange={(materials) => setV((p) => ({ ...p, materials }))} />
        </Field>
        <p className="-mt-2 text-xs text-muted-foreground">
          Puedes combinar varios materiales; la técnica va en su propio campo. ¿No ves el tuyo? Usa «Otros» y lo describes en la descripción.
        </p>
        <Field id="size" label="Talla (opcional)" error={errors.size}>
          <select id="size" className={selectCls} value={v.size} onChange={set("size")}>
            <option value="">Sin talla</option>
            <optgroup label="Prendas">
              {SIZES.slice(0, 6).map((s) => <option key={s} value={s}>{s}</option>)}
            </optgroup>
            <optgroup label="Sin talla específica">
              <option value="Única">Única</option>
            </optgroup>
            <optgroup label="Calzado">
              {SIZES.slice(7).map((s) => <option key={s} value={s}>{s}</option>)}
            </optgroup>
          </select>
        </Field>
        <Field id="technique" label="Técnica (opcional)" error={errors.technique}>
          <Input id="technique" value={v.technique} onChange={set("technique")} placeholder="Telar de cintura, torno, filigrana…" />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="dimensions" label="Dimensiones (opcional)" error={errors.dimensions}>
          <Input id="dimensions" value={v.dimensions} onChange={set("dimensions")} placeholder="120 x 180 cm" />
        </Field>
        <Field id="weight_kg" label="Peso en kg (opcional)" error={errors.weight_kg}>
          <Input id="weight_kg" inputMode="decimal" value={v.weight_kg} onChange={set("weight_kg")} placeholder="0.8" />
        </Field>
      </div>

      <fieldset className="space-y-4 rounded-xl border border-border p-4">
        <legend className="px-1 font-display text-lg font-semibold text-earth">Ubicación de origen</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={v.origin_uses_workshop}
            onChange={(e) => setV((p) => ({ ...p, origin_uses_workshop: e.target.checked }))} />
          Usar ubicación del taller
        </label>
        {v.origin_uses_workshop && (
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 text-primary" />
            {wsLoc ?? "Tu taller aún no tiene ubicación. Complétala en Perfil del taller o elige un origen diferente."}
          </p>
        )}
        <Field id="origin_diff" label="¿El producto tiene un lugar de origen diferente al taller?">
          <select id="origin_diff" className={selectCls} value={v.origin_uses_workshop ? "no" : "si"}
            onChange={(e) => setV((p) => ({ ...p, origin_uses_workshop: e.target.value === "no" }))}>
            <option value="no">No</option>
            <option value="si">Sí</option>
          </select>
        </Field>
        {!v.origin_uses_workshop && (
          <div className="grid gap-4 sm:grid-cols-3">
            <UbigeoSelects
              value={{ department_code: v.origin_department_code, province_code: v.origin_province_code, district_code: v.origin_district_code }}
              errors={{ department_code: errors.origin_department_code, province_code: errors.origin_province_code, district_code: errors.origin_district_code }}
              onChange={(u) => setV((p) => ({ ...p, origin_department_code: u.department_code, origin_province_code: u.province_code, origin_district_code: u.district_code }))}
            />
          </div>
        )}
      </fieldset>

      <Field id="main_image" label="Imagen principal *" error={errors.main_image_path}>
        <div className="flex items-center gap-4">
          {v.main_image_path && urls.data?.[v.main_image_path] ? (
            <img src={urls.data[v.main_image_path]} alt="Imagen principal" className="h-24 w-24 rounded-xl object-cover" />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground">
              <ImagePlus className="h-6 w-6" />
            </div>
          )}
          <Input id="main_image" type="file" accept="image/*" onChange={onMain} className="max-w-xs" />
        </div>
      </Field>
      <Field id="extra_images" label={`Imágenes adicionales (hasta ${MAX_EXTRA})`}>
        <div className="flex flex-wrap items-center gap-3">
          {v.image_paths.map((p) => (
            <div key={p} className="relative">
              {urls.data?.[p] && <img src={urls.data[p]} alt="" className="h-16 w-16 rounded-lg object-cover" />}
              <button
                type="button"
                aria-label="Quitar imagen"
                className="absolute -right-2 -top-2 rounded-full bg-destructive p-0.5 text-destructive-foreground"
                onClick={() => setV((x) => ({ ...x, image_paths: x.image_paths.filter((y) => y !== p) }))}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          {v.image_paths.length < MAX_EXTRA && (
            <Input id="extra_images" type="file" accept="image/*" multiple onChange={onExtra} className="max-w-xs" />
          )}
        </div>
      </Field>
      {uploading && <p className="text-sm text-muted-foreground">Subiendo imagen…</p>}

      {!canPublish && (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          Tu taller aún no está verificado. Puedes guardar este producto como borrador y publicarlo cuando tu taller sea aprobado.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="button" variant="outline" disabled={saving || uploading} onClick={() => submit("draft")}>
          Guardar como borrador
        </Button>
        <Button type="button" disabled={saving || uploading || !canPublish} onClick={() => submit("published")}>
          {saving ? "Guardando…" : "Publicar"}
        </Button>
      </div>
    </form>
  );
}
