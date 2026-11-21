import { profileSchema, recoveryEmailSchema, workshopSchema } from "@/lib/validation";

export const verificationLabels: Record<string, string> = {
  incomplete: "Registro incompleto",
  pending: "Pendiente de verificación",
  verified: "Taller verificado",
  rejected: "Registro incompleto",
};

export function canReviewWorkshop(roles: readonly string[], reviewerId: string, artisanId: string) {
  return roles.includes("admin") && reviewerId !== artisanId;
}

interface RegistrationData {
  workshop_name: string;
  bio: string;
  department_code: string | null;
  province_code: string | null;
  district_code: string | null;
  address_line: string | null;
  address_number: string | null;
  postal_code: string | null;
  reference: string | null;
  profile: { full_name: string; email: string; phone: string } | null;
}

export function registrationRequirements(w: RegistrationData) {
  const workshop = workshopSchema.safeParse({ ...w, department_code: w.department_code ?? "", province_code: w.province_code ?? "", district_code: w.district_code ?? "", address_line: w.address_line ?? "", address_number: w.address_number ?? "", postal_code: w.postal_code ?? "", reference: w.reference ?? "" });
  const profile = profileSchema.safeParse({ full_name: w.profile?.full_name ?? "", phone: (w.profile?.phone ?? "").replace(/^\+51/, "") });
  const workshopIssues = workshop.success ? [] : workshop.error.issues;
  const profileIssues = profile.success ? [] : profile.error.issues;
  return [
    { label: "Nombre del artesano", complete: !profileIssues.some((i) => i.path[0] === "full_name") },
    { label: "Correo electrónico", complete: recoveryEmailSchema.safeParse({ email: w.profile?.email ?? "" }).success },
    { label: "Teléfono", complete: !profileIssues.some((i) => i.path[0] === "phone") },
    ...([
      ["Nombre del taller", "workshop_name"], ["Descripción del taller", "bio"],
      ["Departamento", "department_code"], ["Provincia", "province_code"],
      ["Distrito", "district_code"], ["Dirección del taller", "address_line"],
    ] as const).map(([label, field]) => ({ label, complete: !workshopIssues.some((i) => i.path[0] === field) })),
  ];
}