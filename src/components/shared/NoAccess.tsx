"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import { useSession } from "@/core/auth/session";
import { homePathFor } from "@/core/rbac/permissions";

export function NoAccess() {
  const { t } = useI18n();
  const { role } = useSession();
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
        <ShieldAlert className="h-10 w-10 text-red-500" />
        <h2 className="font-semibold">{t("common.noAccess")}</h2>
        <p className="max-w-md text-sm text-muted-foreground">{t("common.noAccessBody")}</p>
        <Link href={homePathFor(role)} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          {t("common.backHome")}
        </Link>
      </CardContent>
    </Card>
  );
}
