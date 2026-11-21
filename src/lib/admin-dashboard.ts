export interface AdminListItem {
  user_id: string;
  workshop_name: string;
  verification_status: string;
  created_at: string;
  hidden_at?: string | null;
  profile: { full_name: string; email: string } | null;
  province: { department: { name: string } | null } | null;
}

export function adminStatusCounts(items: readonly AdminListItem[]) {
  const active = items.filter((item) => !item.hidden_at);
  return {
    all: active.length,
    pending: active.filter((item) => item.verification_status === "pending").length,
    verified: active.filter((item) => item.verification_status === "verified").length,
    incomplete: active.filter((item) =>
      ["incomplete", "rejected"].includes(item.verification_status),
    ).length,
  };
}

export function adminArtisanRows<T extends AdminListItem>(
  items: readonly T[],
  query: string,
  status: string,
  department: string,
  sort: string,
) {
  const search = query.trim().toLocaleLowerCase("es");
  return items
    .filter(
      (item) =>
        (status === "hidden" ? !!item.hidden_at : !item.hidden_at) &&
        (status === "hidden" || status === "all" ||
          item.verification_status === status ||
          (status === "incomplete" && item.verification_status === "rejected")) &&
        (department === "all" || item.province?.department?.name === department) &&
        `${item.workshop_name} ${item.profile?.full_name ?? ""} ${item.profile?.email ?? ""}`
          .toLocaleLowerCase("es")
          .includes(search),
    )
    .sort((a, b) => {
      if (sort === "name") return a.workshop_name.localeCompare(b.workshop_name, "es");
      if (sort === "oldest") return Date.parse(a.created_at) - Date.parse(b.created_at);
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });
}
