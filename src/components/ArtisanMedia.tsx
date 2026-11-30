import { useState } from "react";
import { Facebook, Instagram, Music2, Play } from "lucide-react";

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

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m?.[1] ?? null;
}

export function embedUrl(url: string): string | null {
  const yt = youtubeId(url);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

/** YouTube shows only a thumbnail until the visitor presses play, so the player never slows the page. */
export function VideoEmbed({ url }: { url: string }) {
  const [playing, setPlaying] = useState(false);
  const yt = youtubeId(url);
  if (yt)
    return (
      <div className="relative aspect-video overflow-hidden rounded-2xl border border-border bg-earth">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`}
            title="Conoce mi historia"
            className="h-full w-full"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" aria-label="Reproducir: Conoce mi historia">
            <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" width={480} height={360} className="h-full w-full object-cover opacity-85 transition-opacity group-hover:opacity-100" />
            <span className="absolute inset-0 bg-earth/30" aria-hidden />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex items-center gap-2 rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground shadow-lg transition-transform group-hover:scale-105">
                <Play className="h-5 w-5 fill-current" /> Conoce mi historia
              </span>
            </span>
          </button>
        )}
      </div>
    );
  const embed = embedUrl(url);
  if (embed)
    return (
      <div className="aspect-video overflow-hidden rounded-2xl border border-border bg-earth">
        <iframe src={embed} title="Video de presentación" className="h-full w-full" loading="lazy" allowFullScreen />
      </div>
    );
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
      Ver video de presentación ↗
    </a>
  );
}
