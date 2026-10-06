import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/auth-fields";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { VideoEmbed } from "@/components/ArtisanMedia";
import { useProfile } from "@/components/ProfileForm";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { useMyWorkshop } from "@/lib/artisan";
import { PRODUCT_BUCKET } from "@/lib/catalog";
import { presenceSchema, storySchema } from "@/lib/validation";

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-earth">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const MAX = 5 * 1024 * 1024;

export function AvatarCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: profile } = useProfile();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function setPath(path: string | null) {
    const old = profile?.avatar_url;
    const { error } = await supabase.from("profiles").update({ avatar_url: path }).eq("id", user!.id);
    if (error) throw error;
    if (old && old !== path) await supabase.storage.from(PRODUCT_BUCKET).remove([old]);
    await qc.invalidateQueries({ queryKey: ["profile", user?.id] });
  }

  async function onFile(f: File | undefined): Promise<void> {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) {
      toast.error("Usa una imagen JPG, PNG o WEBP");
      return;
    }
    if (f.size > MAX) {
      toast.error("La foto no debe superar 5 MB");
      return;
    }
    setBusy(true);
    try {
      const path = `${user!.id}/avatar-${Date.now()}.${f.name.split(".").pop()}`;
      const { error } = await supabase.storage.from(PRODUCT_BUCKET).upload(path, f, { contentType: f.type });
      if (error) throw error;
      await setPath(path);
      toast.success("Foto de perfil guardada");
    } catch {
      toast.error("No se pudo subir la foto");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <Card title="Foto de perfil" hint="Opcional. Aparecerá en tu panel, tu ficha pública y junto a tus productos.">
      <div className="flex flex-wrap items-center gap-5">
        <ArtisanAvatar path={profile?.avatar_url ?? null} name={profile?.full_name ?? null} className="h-24 w-24 text-3xl" />
        <div className="flex flex-wrap gap-2">
          <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onFile(e.target.files?.[0])} aria-label="Subir foto de perfil" />
          <Button type="button" variant="outline" disabled={busy} onClick={() => ref.current?.click()}>
            <Camera className="mr-2 h-4 w-4" />
            {busy ? "Subiendo…" : profile?.avatar_url ? "Reemplazar foto" : "Subir foto"}
          </Button>
          {profile?.avatar_url && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await setPath(null);
                  toast.success("Foto eliminada");
                } catch {
                  toast.error("No se pudo eliminar la foto");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Eliminar
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function useWorkshopSave(msg: string) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Tables"]["artisan_workshops"]["Update"]) => {
      const { error } = await supabase.from("artisan_workshops").update(payload).eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(msg);
      qc.invalidateQueries({ queryKey: ["workshop", user?.id] });
    },
    onError: () => toast.error("No se pudo guardar"),
  });
}

function errorsOf(issues: { path: (string | number)[]; message: string }[]) {
  const e: Record<string, string> = {};
  issues.forEach((i) => (e[String(i.path[0])] ??= i.message));
  return e;
}

const STORY_FIELDS = [
  { k: "story", label: "Historia del artesano / taller", rows: 5, ph: "¿Cómo empezó tu taller? ¿Quién te enseñó el oficio?" },
  { k: "team", label: "Quiénes participan en el taller", rows: 2, ph: "Ej. Mi madre, mis dos hijas y yo." },
  { k: "work_meaning", label: "Qué representa tu trabajo", rows: 3 },
  { k: "inspiration", label: "Inspiración o tradición artesanal", rows: 3 },
] as const;

export function StoryCard() {
  const { data: w } = useMyWorkshop();
  const [v, setV] = useState<Record<string, string> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useWorkshopSave("Tu historia se guardó");

  useEffect(() => {
    if (w && !v)
      setV({
        story: w.story ?? "",
        years_experience: w.years_experience?.toString() ?? "",
        team: w.team ?? "",
        work_meaning: w.work_meaning ?? "",
        inspiration: w.inspiration ?? "",
      });
  }, [w, v]);
  if (!v) return null;

  return (
    <Card title="Mi historia" hint="Todos los campos son opcionales. Cuéntale al comprador quién está detrás de cada pieza.">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const p = storySchema.safeParse(v);
          if (!p.success) return setErrors(errorsOf(p.error.issues));
          setErrors({});
          save.mutate(p.data);
        }}
      >
        {STORY_FIELDS.slice(0, 1).map((f) => (
          <Field key={f.k} id={f.k} label={f.label} error={errors[f.k]}>
            <Textarea id={f.k} rows={f.rows} placeholder={f.ph} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
          </Field>
        ))}
        <Field id="years_experience" label="Años de experiencia" error={errors.years_experience}>
          <Input id="years_experience" inputMode="numeric" className="max-w-[140px]" value={v["years_experience"]} onChange={(e) => setV({ ...v, years_experience: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
        </Field>
        {STORY_FIELDS.slice(1).map((f) => (
          <Field key={f.k} id={f.k} label={f.label} error={errors[f.k]}>
            <Textarea id={f.k} rows={f.rows} placeholder={"ph" in f ? (f as { ph: string }).ph : undefined} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
          </Field>
        ))}
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "Guardando…" : "Guardar historia"}</Button>
        </div>
      </form>
    </Card>
  );
}

export function PresenceCard() {
  const { data: w } = useMyWorkshop();
  const [v, setV] = useState<Record<string, string> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useWorkshopSave("Redes y video guardados");

  useEffect(() => {
    if (w && !v)
      setV({
        instagram_url: w.instagram_url ?? "",
        tiktok_url: w.tiktok_url ?? "",
        facebook_url: w.facebook_url ?? "",
        video_url: w.video_url ?? "",
      });
  }, [w, v]);
  if (!v) return null;

  const fields = [
    { k: "instagram_url", label: "Instagram", ph: "https://instagram.com/tu_taller" },
    { k: "tiktok_url", label: "TikTok", ph: "https://tiktok.com/@tu_taller" },
    { k: "facebook_url", label: "Facebook", ph: "https://facebook.com/tu_taller" },
  ];

  return (
    <form
      noValidate
      className="space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        const p = presenceSchema.safeParse(v);
        if (!p.success) return setErrors(errorsOf(p.error.issues));
        setErrors({});
        save.mutate(p.data);
      }}
    >
      <Card title="Mis redes sociales" hint="Opcionales. Deja vacías las que no uses; solo se mostrarán las que agregues.">
        <div className="grid gap-4 sm:grid-cols-3">
          {fields.map((f) => (
            <Field key={f.k} id={f.k} label={f.label} error={errors[f.k]}>
              <Input id={f.k} placeholder={f.ph} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
            </Field>
          ))}
        </div>
      </Card>
      <Card title="Video de presentación" hint="Cuéntale a la comunidad AYNI quién eres, qué haces y qué significa tu trabajo.">
        <Field id="video_url" label="Enlace del video (YouTube, Vimeo, TikTok…) — opcional" error={errors.video_url}>
          <div className="flex gap-2">
            <Input id="video_url" placeholder="https://youtube.com/watch?v=…" value={v["video_url"]} onChange={(e) => setV({ ...v, video_url: e.target.value })} />
            {v["video_url"] && (
              <Button type="button" variant="ghost" onClick={() => setV({ ...v, video_url: "" })} aria-label="Quitar video">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Field>
        {w?.video_url && <VideoEmbed url={w.video_url} />}
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "Guardando…" : "Guardar redes y video"}</Button>
        </div>
      </Card>
    </form>
  );
}
