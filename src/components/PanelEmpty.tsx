import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function PanelEmpty({
  title,
  icon: Icon,
  message,
  hint,
  action,
}: {
  title?: string;
  icon: LucideIcon;
  message: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div>
      {title && <h1 className="font-display text-4xl font-semibold text-earth">{title}</h1>}
      <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-primary">
          <Icon className="h-6 w-6" />
        </span>
        <p className="mt-4 font-display text-xl font-semibold text-earth">{message}</p>
        {hint && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p>}
        {action && <div className="mt-6">{action}</div>}
      </div>
    </div>
  );
}
