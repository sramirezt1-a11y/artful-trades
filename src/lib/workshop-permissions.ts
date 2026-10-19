export function canEditWorkshop(userId: string | undefined, ownerId: string | undefined, roles: readonly string[]) {
  return Boolean(userId && ownerId && userId === ownerId && roles.includes("artisan"));
}