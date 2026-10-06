import { useImageUrls } from "@/lib/catalog";
import { initials } from "@/lib/artisan";
import { cn } from "@/lib/utils";

/** Profile photo from storage, or an AYNI monogram with initials. */
export function ArtisanAvatar({ path, name, className }: { path?: string | null | undefined; name?: string | null | undefined; className?: string }) {
  const { data } = useImageUrls(path ? [path] : []);
  const url = path ? data?.[path] : undefined;
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-card bg-primary font-display font-semibold text-primary-foreground shadow-sm",
        className ?? "h-16 w-16 text-xl",
      )}
    >
      {url ? <img src={url} alt={`Foto de ${name ?? "artesano"}`} className="h-full w-full object-cover" /> : initials(name)}
    </span>
  );
}
