"use client";

import Link from "next/link";
import { LogOut, RotateCcw } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { homePathFor } from "@/core/rbac/permissions";
import { getRepositories } from "@/data/provider";
import { NotificationBell } from "@/modules/notifications/NotificationBell";
import { DemoRoleSwitcher } from "./DemoRoleSwitcher";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";

export function TopBar() {
  const { t } = useI18n();
  const { role, logout } = useSession();

  async function resetDemo() {
    await getRepositories().resetDemoData();
    window.location.reload();
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-t-[3px] border-t-primary bg-card px-3 md:px-5">
      <Link href={homePathFor(role)} className="flex items-center gap-3" aria-label={t("app.name")}>
        {/* Dar ekranda kare "cv" simgesi, geniş ekranda tam logo */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/icon-192.png" alt="" className="h-8 w-8 shrink-0 rounded-sm sm:hidden" />
        <Logo className="hidden h-6 shrink-0 sm:inline-block md:h-7" />
        <span className="hidden border-l pl-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground lg:block">{t("app.tagline")}</span>
      </Link>

      <div className="flex items-center gap-2">
        <DemoRoleSwitcher />
        <NotificationBell />
        <LanguageToggle />
        <ThemeToggle />
        <Button
          variant="ghost"
          size="icon"
          className="hidden sm:inline-flex"
          onClick={resetDemo}
          title={t("common.resetDemo")}
          aria-label={t("common.resetDemo")}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={logout} title={t("auth.logout")} aria-label={t("auth.logout")}>
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
