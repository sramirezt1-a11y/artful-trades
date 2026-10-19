import { Link, Outlet } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

export type PanelNavItem = { to: string; label: string; icon: LucideIcon; exact?: boolean };

/** Sidebar + content layout shared by the buyer and artisan areas. */
export function PanelLayout({ title, nav }: { title: string; nav: readonly PanelNavItem[] }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[240px_1fr]">
      <aside className="min-w-0 md:sticky md:top-6 md:self-start">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-[0.2em] text-secondary">{title}</p>
        <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-2 md:flex-col">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.exact ?? false }}
              className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" }}
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </Link>
          ))}
        </nav>
      </aside>
      <section className="min-w-0">
        <Outlet />
      </section>
    </div>
  );
}
