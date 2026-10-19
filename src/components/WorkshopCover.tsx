import { ImageIcon } from "lucide-react";
import { useImageUrls } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/** One signed-image presentation for the editor and public workshop profile. */
export function WorkshopCover({ path, name, className }: { path?: string | null | undefined; name?: string | null | undefined; className?: string }) {
  const { data } = useImageUrls(path ? [path] : []);
  const url = path ? data?.[path] : undefined;
  return (
    <div className={cn("relative aspect-[3/1] w-full min-w-0 overflow-hidden bg-accent", className)}>
      {url ? <img src={url} alt={`Portada de ${name ?? "taller"}`} className="h-full w-full object-cover" /> : (
        <div className="flex h-full items-center justify-center text-secondary">
          <div aria-hidden="true" className="andean-pattern absolute inset-0 opacity-[0.06]" />
          <ImageIcon className="h-10 w-10 opacity-40" aria-hidden="true" />
        </div>
      )}
      <div className="andean-band absolute inset-x-0 bottom-0 h-1" aria-hidden="true" />
    </div>
  );
}