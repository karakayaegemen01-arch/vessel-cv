"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PORTAL_NAV } from "@/components/layout/nav-config";
import { Card } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import { InstallCard } from "@/components/pwa/InstallCard";

export function PortalMoreView() {
  const { t } = useI18n();
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">{t("portal.moreTitle")}</h1>
      <Card>
        <ul className="divide-y">
          {PORTAL_NAV.filter((i) => !i.bottom).map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <Link href={`/portal/${item.key}`} className="flex items-center gap-3 px-4 py-3.5 text-sm hover:bg-muted">
                  <Icon className="h-5 w-5 text-primary" />
                  <span className="flex-1">{t(`nav.${item.key}`)}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
      <div className="mt-4">
        <InstallCard />
      </div>
    </>
  );
}
