/**
 * Only verified workshops may make a product visible in the public catalog.
 * A product that is already published stays editable; the database trigger
 * `guard_product_publication` enforces the same rule.
 */
export const PUBLISH_REQUIRES_VERIFICATION = "Solo los talleres verificados pueden publicar productos";

export function canPublishProduct(verificationStatus: string | null | undefined, currentStatus?: "draft" | "published" | null) {
  return verificationStatus === "verified" || currentStatus === "published";
}

export function publishErrorMessage(error: unknown, fallback: string) {
  const message = typeof error === "object" && error !== null && "message" in error ? String((error as { message: unknown }).message) : "";
  return message.includes(PUBLISH_REQUIRES_VERIFICATION)
    ? "Tu taller aún no está verificado. Guarda el producto como borrador y publícalo cuando sea aprobado."
    : fallback;
}
