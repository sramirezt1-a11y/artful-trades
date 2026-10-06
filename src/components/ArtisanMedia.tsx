import { Facebook, Instagram, Music2 } from "lucide-react";

type Socials = { instagram_url?: string | null; tiktok_url?: string | null; facebook_url?: string | null };

/** Only renders icons for networks that were filled in. */
export function SocialLinks({ s }: { s: Socials }) {
  const items = [
    { url: s.instagram_url, label: "Instagram", Icon: Instagram },
    { url: s.tiktok_url, label: "TikTok", Icon: Music2 },
    { url: s.facebook_url, label: "Facebook", Icon: Facebook },
  ].filter((i) => i.url);
  if (!items.length) return null;
  return (
    <div className="flex gap-2">
      {items.map(({ url, label, Icon }) => (
        <a
          key={label}
          href={url!}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-earth transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          <Icon className="h-4 w-4" />
        </a>
      ))}
    </div>
  );
}

export function embedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

export function VideoEmbed({ url }: { url: string }) {
  const embed = embedUrl(url);
  if (embed)
    return (
      <div className="aspect-video overflow-hidden rounded-2xl border border-border bg-earth">
        <iframe src={embed} title="Video de presentación" className="h-full w-full" allowFullScreen />
      </div>
    );
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url))
    return <video src={url} controls className="w-full rounded-2xl border border-border" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
      Ver video de presentación ↗
    </a>
  );
}
