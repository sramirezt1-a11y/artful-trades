import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Trash2, Facebook, Instagram, Music2, Pencil, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/auth-fields";
import { ArtisanAvatar } from "@/components/ArtisanAvatar";
import { WorkshopCover } from "@/components/WorkshopCover";
import { VideoEmbed } from "@/components/ArtisanMedia";
import { useProfile } from "@/components/ProfileForm";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { useMyWorkshop } from "@/lib/artisan";
import { PRODUCT_BUCKET } from "@/lib/catalog";
import { presenceSchema, storySchema } from "@/lib/validation";
import { canEditWorkshop } from "@/lib/workshop-permissions";

function Card({ title, hint, children, collapsible = false }: { title: string; hint?: string | undefined; children: ReactNode; collapsible?: boolean }) {
  if (collapsible)
    return (
      <details className="group border-t border-border py-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-earth">{title}</h2>
            {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
          </div>
          <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary"><Pencil className="h-4 w-4" />Editar<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></span>
        </summary>
        <div className="mt-5 space-y-5">{children}</div>
      </details>
    );
  return (
    <section className="space-y-5 border-t border-border py-7">
      <div>
        <h2 className="font-display text-2xl font-semibold text-earth">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const MAX = 5 * 1024 * 1024;

export function CoverCard() {
  const { user, roles } = useAuth();
  const { data: workshop } = useMyWorkshop();
  const qc = useQueryClient();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file?: File) {
    if (!file || !user || !workshop || !canEditWorkshop(user.id, workshop.user_id, roles)) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return void toast.error("Usa una imagen JPG, PNG o WEBP");
    if (file.size > MAX) return void toast.error("La foto no debe superar 5 MB");
    setBusy(true);
    const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const path = `${user.id}/cover-${crypto.randomUUID()}.${extension}`;
    try {
      const uploaded = await supabase.storage.from(PRODUCT_BUCKET).upload(path, file, { contentType: file.type });
      if (uploaded.error) throw uploaded.error;
      const saved = await supabase.from("artisan_workshops").update({ cover_image_path: path }).eq("user_id", user.id).select("user_id").single();
      if (saved.error) {
        await supabase.storage.from(PRODUCT_BUCKET).remove([path]);
        throw saved.error;
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["workshop", user.id] }),
        qc.invalidateQueries({ queryKey: ["public-artisan", user.id] }),
      ]);
      toast.success("Portada guardada");
    } catch {
      toast.error("No se pudo guardar la portada. Tu portada anterior se conserva.");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold text-earth">Portada del taller</h2>
        <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Subir portada del taller" onChange={(e) => void upload(e.target.files?.[0])} />
        <Button variant="outline" type="button" disabled={busy || !workshop} onClick={() => ref.current?.click()}>
          <Camera className="mr-2 h-4 w-4" />{busy ? "Subiendo…" : workshop?.cover_image_path ? "Cambiar portada" : "Subir portada"}
        </Button>
      </div>
      <WorkshopCover path={workshop?.cover_image_path} name={workshop?.workshop_name} className="rounded-lg" />
    </section>
  );
}

export function AvatarCard({ integrated = false }: { integrated?: boolean }) {
  const { user, roles } = useAuth();
  const { data: workshop } = useMyWorkshop();
  const qc = useQueryClient();
  const { data: profile } = useProfile();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function setPath(path: string | null) {
    if (!user || !canEditWorkshop(user.id, workshop?.user_id, roles)) throw new Error("No puedes editar este taller");
    const old = profile?.avatar_url;
    const { error } = await supabase.from("profiles").update({ avatar_url: path }).eq("id", user.id);
    if (error) throw error;
    if (old && old !== path) await supabase.storage.from(PRODUCT_BUCKET).remove([old]);
    await qc.invalidateQueries({ queryKey: ["profile", user?.id] });
    await qc.invalidateQueries({ queryKey: ["public-artisan", user.id] });
  }

  async function onFile(f: File | undefined): Promise<void> {
    if (!f || !user || !canEditWorkshop(user.id, workshop?.user_id, roles)) return;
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
      const path = `${user.id}/avatar-${Date.now()}.${f.name.split(".").pop()}`;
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

  const content = (
      <div className={`relative flex flex-wrap items-end gap-5 ${integrated ? "-mt-12 px-4" : ""}`}>
        <ArtisanAvatar path={profile?.avatar_url ?? null} name={profile?.full_name ?? null} className="relative h-36 w-36 shrink-0 border-4 text-4xl" />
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
  );
  return integrated ? content : <Card title="Foto de perfil" hint="Opcional. Aparecerá en tu panel, tu ficha pública y junto a tus productos.">{content}</Card>;
}

function useWorkshopSave(msg: string) {
  const { user, roles } = useAuth();
  const { data: workshop } = useMyWorkshop();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Database["public"]["Tables"]["artisan_workshops"]["Update"]) => {
      if (!user || !canEditWorkshop(user.id, workshop?.user_id, roles)) throw new Error("No puedes editar este taller");
      const { error } = await supabase.from("artisan_workshops").update(payload).eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(msg);
      qc.invalidateQueries({ queryKey: ["workshop", user?.id] });
      qc.invalidateQueries({ queryKey: ["public-artisan", user?.id] });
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
    <Card collapsible title="Mi historia" hint="Opcional. Historia, experiencia, equipo, significado e inspiración.">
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
            <Textarea id={f.k} rows={f.rows} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
          </Field>
        ))}
        <Field id="years_experience" label="Años de experiencia" error={errors["years_experience"]}>
          <Input id="years_experience" inputMode="numeric" className="max-w-[140px]" value={v["years_experience"]} onChange={(e) => setV({ ...v, years_experience: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
        </Field>
        {STORY_FIELDS.slice(1).map((f) => (
          <Field key={f.k} id={f.k} label={f.label} error={errors[f.k]}>
            <Textarea id={f.k} rows={f.rows} placeholder={(f as { ph?: string }).ph} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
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
    { k: "instagram_url", label: "Instagram", ph: "https://instagram.com/tu_taller", Icon: Instagram },
    { k: "tiktok_url", label: "TikTok", ph: "https://tiktok.com/@tu_taller", Icon: Music2 },
    { k: "facebook_url", label: "Facebook", ph: "https://facebook.com/tu_taller", Icon: Facebook },
  ];

  return (
    <form
      noValidate
      className=""
      onSubmit={(e) => {
        e.preventDefault();
        const p = presenceSchema.safeParse(v);
        if (!p.success) return setErrors(errorsOf(p.error.issues));
        setErrors({});
        save.mutate(p.data);
      }}
    >
      <Card collapsible title="Redes sociales y video" hint="Opcional. Solo se mostrarán las redes que agregues.">
        <div className="grid gap-4">
          {fields.map((f) => (
            <Field key={f.k} id={f.k} label={f.label} error={errors[f.k]}>
              <div className="relative">
                <f.Icon className="absolute left-3 top-3 h-4 w-4 text-secondary" aria-hidden="true" />
                <Input id={f.k} className="pl-10" placeholder={f.ph} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
              </div>
            </Field>
          ))}
        </div>
        <Field id="video_url" label="Video de YouTube: cuenta tu historia, tradiciones o proceso — opcional" error={errors["video_url"]}>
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
