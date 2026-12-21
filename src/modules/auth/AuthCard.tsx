"use client";

import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useI18n } from "@/core/i18n/I18nProvider";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col border-t-[3px] border-t-primary bg-background">
      <div className="flex justify-end gap-2 p-3">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <div className="flex flex-1 items-start justify-center px-4 pb-10 sm:items-center">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center text-center">
            <Logo className="h-10" />
            <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{t("app.tagline")}</p>
          </div>
          <div className="rounded-sm border border-t-[3px] border-t-ink bg-card p-6">
            <h1 className="text-lg font-bold">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            <div className="mt-5">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
