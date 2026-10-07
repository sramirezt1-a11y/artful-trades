/**
 * Materials available when an artisan registers a product.
 *
 * Materials only: techniques (telar de cintura, torno, filigrana…) and
 * categories stay independent fields, so a piece is never described by
 * mixing the three concepts. Grouped so a 23-option picker stays scannable.
 */
export const MATERIAL_GROUPS = [
  { label: "Textiles y fibras", items: ["Alpaca", "Lana de oveja", "Algodón", "Fibra vegetal", "Tela", "Hilo / fibras textiles"] },
  { label: "Materias vegetales", items: ["Totora", "Paja / fibras naturales", "Junco", "Mate / calabaza", "Semillas"] },
  { label: "Cerámica y piedra", items: ["Arcilla / cerámica", "Piedra natural", "Piedra de Huamanga", "Yeso / pasta"] },
  { label: "Metales", items: ["Plata", "Cobre", "Bronce", "Metal"] },
  { label: "Madera y cuero", items: ["Madera", "Cuero"] },
  { label: "Vidrio y otros", items: ["Vidrio", "Otros"] },
] as const;

/** Flat list, in display order: catalog filter and validation both use this. */
export const MATERIALS: readonly string[] = MATERIAL_GROUPS.flatMap((g) => [...g.items]);
