export function canAccessPanel(roles: readonly string[], requiredRole: string) {
  if (roles.includes("admin")) return requiredRole === "admin";
  return roles.includes(requiredRole);
}