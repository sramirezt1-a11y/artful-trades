export function isDemoPreviewHost(host: string): boolean {
  const normalized = host.toLowerCase();
  return normalized === "localhost" || normalized === "127.0.0.1" || /^(?:id-preview|preview)(?:-[a-z0-9]+)?--[a-z0-9-]+\.lovable\.app$/.test(normalized);
}

/** Demo authorization is server-side and limited to AYNI's own site and previews. */
export function isDemoPaymentHost(host: string): boolean {
  return host.toLowerCase() === "artful-trades.lovable.app" || isDemoPreviewHost(host);
}