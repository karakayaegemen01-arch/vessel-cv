"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { Loading } from "@/components/shared/Loading";
import { SeaScene } from "@/components/brand/SeaScene";
import { Button } from "@/components/ui/button";
import { useForcePasswordChange, useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { can, isOfficeRole } from "@/core/rbac/permissions";
import { cn } from "@/lib/utils";
import { CURRENT_PHASE, NAV_GROUP_LABELS, OFFICE_NAV, type NavItem } from "./nav-config";
import { TopBar } from "./TopBar";
import { OfflineBanner } from "@/components/pwa/OfflineBanner";

const GROUPS: NavItem["group"][] = ["operations", "finance", "communication", "system"];

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const { role } = useSession();
  const { t } = useI18n();
  const pathname = usePathname();
  const items = OFFICE_NAV.filter((item) => can(role, item.permission));

  return (
    <nav className="flex flex-col gap-5 py-4 pr-3">
      {GROUPS.map((group) => {
        const groupItems = items.filter((i) => i.group === group);
        if (groupItems.length === 0) return null;
        return (
          <div key={group}>
            <p className="mb-1.5 px-4 font-display text-xs font-bold text-ink-muted">{t(NAV_GROUP_LABELS[group])}</p>
            <ul className="flex flex-col gap-0.5">
              {groupItems.map((item) => {
                const href = `/office/${item.key}`;
                const active = pathname === href || pathname.startsWith(href + "/");
                const Icon = item.icon;
                return (
                  <li key={item.key}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-2.5 border-l-[3px] px-3 py-2 text-sm transition-colors",
                        active
                          ? "border-primary bg-white/10 font-semibold text-ink-foreground"
                          : "border-transparent text-ink-foreground/75 hover:bg-white/5 hover:text-ink-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {t(
                          role === "vessel" && item.key === "fleet"
                            ? "nav.myCrewList"
                            : role === "vessel" && item.key === "expenses"
                              ? "nav.crewExpenses"
                              : `nav.${item.key}`,
                        )}
                      </span>
                      {item.phase > CURRENT_PHASE && <span className="ml-auto text-[10px] font-medium text-ink-muted/70">F{item.phase}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function OfficeShell({ children }: { children: ReactNode }) {
  const { ready, role } = useSession();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  useForcePasswordChange();

  // Mürettebat rolü ofis paneline giremez
  useEffect(() => {
    if (ready && !isOfficeRole(role)) router.replace("/portal/home");
  }, [ready, role, router]);

  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <div className="min-h-screen">
      <TopBar />
      <OfflineBanner />
      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 flex-col overflow-y-auto bg-ink md:flex">
          {ready && <SideNav />}
          {/* Menünün dibinde ufuk çizgisi */}
          <div className="mt-auto h-20 shrink-0 opacity-70">
            <SeaScene ship={false} />
          </div>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
            <aside className="absolute left-0 top-0 h-full w-72 overflow-y-auto bg-ink">
              <div className="flex h-14 items-center justify-between border-b border-white/10 px-4 text-ink-foreground">
                <span className="text-sm font-semibold">{t("common.menu")}</span>
                <Button variant="ghost" size="icon" className="hover:bg-white/10" onClick={() => setMobileOpen(false)} aria-label="Close">
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <SideNav onNavigate={() => setMobileOpen(false)} />
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 p-4 md:p-6 lg:p-8">
          <Button variant="outline" size="sm" className="mb-4 md:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="h-4 w-4" />
            {t("common.menu")}
          </Button>
          {ready && isOfficeRole(role) ? children : <Loading />}
        </main>
      </div>
    </div>
  );
}
