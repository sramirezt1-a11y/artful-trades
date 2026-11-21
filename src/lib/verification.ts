export const verificationLabels: Record<string, string> = {
  incomplete: "Registro incompleto",
  pending: "Pendiente de verificación",
  verified: "Taller verificado",
  rejected: "Registro incompleto",
};

export function canReviewWorkshop(roles: readonly string[], reviewerId: string, artisanId: string) {
  return roles.includes("admin") && reviewerId !== artisanId;
}