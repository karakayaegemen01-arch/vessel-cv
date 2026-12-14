"use client";

import type { ReactNode } from "react";
import { BRAND_ICON as Anchor } from "@/components/layout/nav-config";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useI18n } from "@/core/i18n/I18nProvider";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-sky-50 to-blue-100 dark:from-slate-950 dark:to-slate-900">
      <div className="flex justify-end gap-2 p-3">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <div className="flex flex-1 items-start justify-center px-4 pb-10 sm:items-center">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow">
              <Anchor className="h-6 w-6" />
            </span>
            <p className="mt-3 text-lg font-semibold">{t("app.name")}</p>
            <p className="text-xs text-muted-foreground">{t("app.tagline")}</p>
          </div>
          <div className="rounded-xl border bg-card p-6 shadow-sm">
            <h1 className="text-lg font-semibold">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            <div className="mt-5">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
