import { z } from "zod";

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
