/**
 * Materials available when an artisan registers a product.
 *
 * Materials only: techniques and categories stay independent fields.
 * A product may combine several materials freely (products.materials).
 */
export const MATERIAL_GROUPS = [
  { label: "Textiles y fibras", items: ["Alpaca", "Lana de oveja", "Algodón", "Fibra vegetal", "Tela", "Hilo / fibras textiles"] },
  { label: "Materias vegetales", items: ["Totora", "Paja / fibras naturales", "Junco", "Mate / calabaza", "Semillas"] },
  { label: "Cerámica y piedra", items: ["Arcilla / cerámica", "Piedra natural", "Piedra de Huamanga", "Yeso / pasta"] },
  { label: "Metales", items: ["Plata", "Cobre", "Bronce", "Metal"] },
  { label: "Otros", items: ["Madera", "Cuero", "Vidrio", "Otros"] },
] as const;

/** Flat list, in display order: catalog filter and validation both use this. */
export const MATERIALS: readonly string[] = MATERIAL_GROUPS.flatMap((g) => [...g.items]);

export const MAX_MATERIALS = 8;

/** Display text for a product's materials, falling back to the legacy single column. */
export function materialsText(p: { materials?: string[] | null; material?: string | null }): string {
  const list = p.materials?.length ? p.materials : p.material ? [p.material] : [];
  return list.join(" + ");
}
