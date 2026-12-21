"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Loading } from "@/components/shared/Loading";
import { useForcePasswordChange, useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { MORE_ICON as More, PORTAL_NAV } from "./nav-config";
import { TopBar } from "./TopBar";
import { OfflineBanner } from "@/components/pwa/OfflineBanner";

export function PortalShell({ children }: { children: ReactNode }) {
  const { ready, role } = useSession();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  useForcePasswordChange();

  // Ofis rolleri mürettebat portalına değil, ofis paneline yönlendirilir
  useEffect(() => {
    if (ready && role !== "crew") router.replace("/office/dashboard");
  }, [ready, role, router]);

  const isActive = (key: string) => pathname === `/portal/${key}`;
  const bottomItems = PORTAL_NAV.filter((i) => i.bottom);
  const moreActive = PORTAL_NAV.some((i) => !i.bottom && isActive(i.key)) || isActive("more");

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <TopBar />
      <OfflineBanner />
      <div className="mx-auto flex max-w-6xl">
        {/* Masaüstü: kenar menü */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-56 shrink-0 border-r bg-card py-3 pr-3 md:block">
          <ul className="flex flex-col gap-0.5">
            {PORTAL_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.key}>
                  <Link
                    href={`/portal/${item.key}`}
                    className={cn(
                      "flex items-center gap-2.5 border-l-[3px] px-3 py-2 text-sm",
                      isActive(item.key)
                        ? "border-primary bg-accent font-semibold text-accent-foreground"
                        : "border-transparent text-foreground/75 hover:bg-muted",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {t(`nav.${item.key}`)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>

        <main className="min-w-0 flex-1 p-4 md:p-6">{ready && role === "crew" ? children : <Loading />}</main>
      </div>

      {/* Mobil: alt menü */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card md:hidden">
        {bottomItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={`/portal/${item.key}`}
              className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px]", isActive(item.key) ? "font-semibold text-primary" : "text-muted-foreground")}
            >
              <Icon className="h-5 w-5" />
              {t(`nav.${item.key}`)}
            </Link>
          );
        })}
        <Link
          href="/portal/more"
          className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px]", moreActive ? "font-semibold text-primary" : "text-muted-foreground")}
        >
          <More className="h-5 w-5" />
          {t("nav.more")}
        </Link>
      </nav>
    </div>
  );
}
