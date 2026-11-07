export function isDemoPreviewHost(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || /^id-preview--[a-z0-9-]+\.lovable\.app$/.test(host);
}