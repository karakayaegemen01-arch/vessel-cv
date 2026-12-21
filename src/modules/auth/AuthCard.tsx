"use client";

import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { SeaScene } from "@/components/brand/SeaScene";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useI18n } from "@/core/i18n/I18nProvider";

/** Giriş ekranları: solda marka sahnesi (geniş ekranda), sağda form */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-ink-foreground lg:flex">
        <div className="absolute inset-x-0 bottom-0 aspect-[600/280]">
          <SeaScene />
          <div className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-ink to-transparent" />
        </div>
        <div className="relative">
          <Logo onDark className="h-10" />
          <p className="mt-8 max-w-md font-display text-[40px] font-bold leading-[1.08]">{t("auth.heroTitle")}</p>
          <p className="mt-4 max-w-md text-base text-ink-muted">{t("auth.heroText")}</p>
        </div>
      </div>

      <div className="flex min-h-screen flex-col border-t-[3px] border-t-primary bg-background lg:border-t-0">
        <div className="flex justify-end gap-2 p-3">
          <LanguageToggle />
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-start justify-center px-4 pb-10 sm:items-center">
          <div className="w-full max-w-sm">
            <div className="mb-6 flex flex-col items-center text-center lg:hidden">
              <Logo className="h-10" />
              <p className="mt-3 font-display text-sm font-semibold text-muted-foreground">{t("app.tagline")}</p>
            </div>
            <div className="rounded-sm border border-t-[3px] border-t-ink bg-card p-6 dark:border-t-primary">
              <h1 className="text-2xl font-bold">{title}</h1>
              {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
              <div className="mt-5">{children}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
