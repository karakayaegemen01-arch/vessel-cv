import type { ReactNode } from "react";

/** Sayfa başlığı: Quicksand başlık, altında deniz haritası ölçek çubuğu (turuncu başlangıç işaretiyle) */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight md:text-[32px]">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {actions}
      </div>
      <div className="relative mt-4">
        <div className="scale-rule" />
        <span className="absolute bottom-0 left-0 h-[3px] w-24 bg-primary" />
      </div>
    </div>
  );
}
