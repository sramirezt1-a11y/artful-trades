import { z } from "zod";
import { MATERIALS } from "@/lib/materials";

export const PHONE_PREFIX = "+51";

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\d{9}$/, { message: "Ingresa exactamente 9 dígitos numéricos" });

export const passwordSchema = z
  .string()
  .min(6, { message: "Mínimo 6 caracteres" })
  .max(72, { message: "Máximo 72 caracteres" })
  .regex(/[A-Z]/, { message: "Debe incluir al menos una mayúscula" })
  .regex(/[a-z]/, { message: "Debe incluir al menos una minúscula" })
  .regex(/\d/, { message: "Debe incluir al menos un número" })
  .regex(/[^A-Za-z0-9]/, { message: "Debe incluir al menos un carácter especial" });

export const passwordRules = [
  { label: "Mínimo 6 caracteres", test: (v: string) => v.length >= 6 },
  { label: "Una mayúscula", test: (v: string) => /[A-Z]/.test(v) },
  { label: "Una minúscula", test: (v: string) => /[a-z]/.test(v) },
  { label: "Un número", test: (v: string) => /\d/.test(v) },
  { label: "Un carácter especial", test: (v: string) => /[^A-Za-z0-9]/.test(v) },
];

const base = {
  full_name: z
    .string()
    .trim()
    .min(2, { message: "Ingresa tu nombre completo" })
    .max(100, { message: "Máximo 100 caracteres" }),
  email: z
    .string()
    .trim()
    .email({ message: "Correo inválido" })
    .max(255, { message: "Máximo 255 caracteres" }),
  phone: phoneSchema,
  password: passwordSchema,
};

export const buyerSchema = z.object(base);

export const artisanSchema = z.object({
  ...base,
  workshop_name: z
    .string()
    .trim()
    .min(2, { message: "Ingresa el nombre de tu taller" })
    .max(120, { message: "Máximo 120 caracteres" }),
  bio: z
    .string()
    .trim()
    .min(20, { message: "Cuéntanos un poco más (mínimo 20 caracteres)" })
    .max(1000, { message: "Máximo 1000 caracteres" }),
});

export const loginSchema = z.object({
  email: z.string().trim().email({ message: "Correo inválido" }),
  password: z.string().min(1, { message: "Ingresa tu contraseña" }),
});

export const fullPhone = (digits: string) => `${PHONE_PREFIX}${digits}`;

export const profileSchema = z.object({
  full_name: base.full_name,
  phone: phoneSchema,
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: `Máximo ${max} caracteres` })
    .transform((v) => (v === "" ? null : v));

export const postalCodeSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{5}$/.test(v), { message: "El código postal debe tener 5 números" })
  .transform((v) => (v === "" ? null : v));

const locationShape = {
    department_code: z.string().regex(/^\d{2}$/, { message: "Selecciona un departamento" }),
    province_code: z.string().regex(/^\d{4}$/, { message: "Selecciona una provincia" }),
    district_code: z.string().regex(/^\d{6}$/, { message: "Selecciona un distrito" }),
    address_line: z
      .string()
      .trim()
      .min(3, { message: "Ingresa la dirección" })
      .max(200, { message: "Máximo 200 caracteres" }),
    address_number: optionalText(50),
    postal_code: postalCodeSchema,
    reference: optionalText(250),
};

const ubigeoChecks = <S extends z.ZodRawShape & typeof locationShape>(schema: z.ZodObject<S>) =>
  schema
  .refine((a: z.infer<z.ZodObject<S>>) => (a.province_code as string).startsWith(a.department_code as string), {
    path: ["province_code"],
    message: "La provincia no pertenece al departamento",
  })
  .refine((a: z.infer<z.ZodObject<S>>) => (a.district_code as string).startsWith(a.province_code as string), {
    path: ["district_code"],
    message: "El distrito no pertenece a la provincia",
  });

export const addressSchema = ubigeoChecks(z.object({ label: optionalText(50), ...locationShape }));

export const workshopSchema = ubigeoChecks(
  z.object({
    workshop_name: z.string().trim().min(2, { message: "Ingresa el nombre de tu taller" }).max(120, { message: "Máximo 120 caracteres" }),
    bio: z.string().trim().min(20, { message: "Mínimo 20 caracteres" }).max(1000, { message: "Máximo 1000 caracteres" }),
    ...locationShape,
  }),
);

/** Optional product sizes: clothing, shoes, or one-size. */
export const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Única", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45"] as const;

export const productSchema = z.object({
  name: z.string().trim().min(3, { message: "Mínimo 3 caracteres" }).max(120, { message: "Máximo 120 caracteres" }),
  description: z.string().trim().min(10, { message: "Mínimo 10 caracteres" }).max(2000, { message: "Máximo 2000 caracteres" }),
  category_id: z.coerce.number({ invalid_type_error: "Selecciona una categoría" }).int().positive({ message: "Selecciona una categoría" }),
  subcategory_id: z.coerce.number({ invalid_type_error: "Selecciona una subcategoría" }).int().positive({ message: "Selecciona una subcategoría" }),
  price: z.coerce
    .number({ invalid_type_error: "Ingresa un precio" })
    .positive({ message: "El precio debe ser mayor a 0" })
    .max(100000, { message: "Precio demasiado alto" })
    .refine((n) => Math.round(n * 100) === n * 100, { message: "Máximo 2 decimales" }),
  stock: z.coerce.number({ invalid_type_error: "Ingresa el stock" }).int({ message: "Debe ser un número entero" }).min(0, { message: "No puede ser negativo" }).max(100000),
  materials: z
    .array(z.string())
    .min(1, { message: "Agrega al menos un material" })
    .max(8, { message: "Máximo 8 materiales" })
    .refine((a) => a.every((v) => (MATERIALS as readonly string[]).includes(v)), { message: "Selecciona materiales de la lista" })
    .refine((a) => new Set(a).size === a.length, { message: "No repitas materiales" }),
  size: z
    .string()
    .default("")
    .refine((v) => v === "" || (SIZES as readonly string[]).includes(v), { message: "Talla inválida" })
    .transform((v) => (v === "" ? null : v)),
  technique: optionalText(80),
  dimensions: optionalText(100),
  weight_kg: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+(\.\d{1,3})?$/.test(v) && Number(v) > 0), { message: "Peso inválido" })
    .transform((v) => (v === "" ? null : Number(v))),
});

/** Empty string -> null so optional fields never block saving. */
const optText = (max: number) =>
  z.string().trim().max(max, { message: `Máximo ${max} caracteres` }).transform((v) => (v === "" ? null : v));

const optUrl = (re: RegExp, msg: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : `https://${v}`))
    .refine((v) => v === null || re.test(v), { message: msg });

export const storySchema = z.object({
  story: optText(3000),
  years_experience: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d{1,3}$/.test(v) && Number(v) <= 100), { message: "Ingresa un número entre 0 y 100" })
    .transform((v) => (v === "" ? null : Number(v))),
  team: optText(500),
  work_meaning: optText(1000),
  inspiration: optText(1000),
});

export const presenceSchema = z.object({
  instagram_url: optUrl(/^https:\/\/(www\.)?instagram\.com\/.+/, "Usa un enlace de instagram.com"),
  tiktok_url: optUrl(/^https:\/\/(www\.)?tiktok\.com\/.+/, "Usa un enlace de tiktok.com"),
  facebook_url: optUrl(/^https:\/\/(www\.|m\.)?(facebook|fb)\.com\/.+/, "Usa un enlace de facebook.com"),
  video_url: optUrl(/^https:\/\/\S+\.\S+/, "Ingresa un enlace de video válido"),
});
