export type SignupKind = "buyer" | "artisan";

export function signupCompletion(kind: SignupKind) {
  return kind === "buyer"
    ? {
        to: "/catalogo" as const,
        message: "¡Bienvenido a AYNI! Explora artesanías únicas y descubre sus historias",
      }
    : { to: "/artesano" as const, message: "¡Bienvenido a AYNI!" };
}