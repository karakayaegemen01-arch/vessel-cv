import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="border-l-4 border-primary pl-3 text-xl font-bold tracking-tight md:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1.5 pl-4 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}
