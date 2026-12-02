import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listArtisansForReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || allowed !== true) throw new Error("No autorizado");
    const { data: workshops, error } = await context.supabase.from("artisan_workshops")
      .select("*, district:ubigeo_districts!workshop_district_fk(name), province:ubigeo_provinces!workshop_province_fk(name, department:ubigeo_departments(name))")
      .order("created_at", { ascending: false });
    if (error) throw new Error("No se pudieron cargar los talleres");
    if (!workshops.length) return [];
    const { data: profiles, error: profileError } = await context.supabase.from("profiles")
      .select("id, full_name, email, phone, avatar_url").in("id", workshops.map((w) => w.user_id));
    if (profileError) throw new Error("No se pudieron cargar los datos de los artesanos");
    const byId = new Map(profiles.map((p) => [p.id, p]));
    // Only after the authenticated role check: sign owner-scoped review photos.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return Promise.all(workshops.map(async (w) => {
      const profile = byId.get(w.user_id) ?? null;
      const paths = [w.cover_image_path, profile?.avatar_url].filter((p): p is string => !!p && p.startsWith(`${w.user_id}/`));
      const { data: signed } = paths.length ? await supabaseAdmin.storage.from("product-images").createSignedUrls(paths, 600) : { data: [] };
      const images = Object.fromEntries((signed ?? []).filter((s) => s.path && s.signedUrl).map((s) => [s.path, s.signedUrl]));
      return { ...w, profile, coverUrl: w.cover_image_path ? images[w.cover_image_path] ?? null : null, avatarUrl: profile?.avatar_url ? images[profile.avatar_url] ?? null : null };
    }));
  });

export const reviewArtisan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ artisanId: z.string().uuid(), approve: z.boolean(), note: z.string().trim().max(1000).default("") })
    .refine((v) => v.approve || v.note.length > 0, { message: "Indica el motivo del rechazo" }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || allowed !== true || context.userId === data.artisanId) throw new Error("No autorizado");
    const { error } = await context.supabase.rpc("review_artisan_workshop", { _artisan_id: data.artisanId, _approve: data.approve, _note: data.note });
    if (error) throw new Error("No se pudo revisar el taller. Comprueba sus datos e inténtalo de nuevo.");
    return { success: true };
  });

export const setWorkshopVisibility = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ artisanId: z.string().uuid(), hidden: z.boolean() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || allowed !== true) throw new Error("No autorizado");
    const { error } = await context.supabase.rpc("set_workshop_visibility", { _artisan_id: data.artisanId, _hidden: data.hidden });
    if (error) throw new Error("No se pudo cambiar la visibilidad del taller. Inténtalo de nuevo.");
    return { success: true };
  });

export const getAdminCommercialData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || allowed !== true) throw new Error("No autorizado");
    const { getAdminCommercialData: loadData } = await import("@/lib/admin-data.server");
    return loadData();
  });