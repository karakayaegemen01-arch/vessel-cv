"use client";

import { Construction } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";
import { useI18n } from "@/core/i18n/I18nProvider";

/** Henüz geliştirilmemiş modüller için yer tutucu sayfa */
export function ModulePlaceholder({ titleKey, descriptionKey, phase }: { titleKey: string; descriptionKey: string; phase: number }) {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t(titleKey)} actions={<Badge tone="blue">{t("common.phaseBadge", { phase })}</Badge>} />
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
          <Construction className="h-10 w-10 text-muted-foreground" />
          <p className="max-w-md text-sm">{t(descriptionKey)}</p>
          <p className="text-xs text-muted-foreground">{t("common.comingSoon", { phase })}</p>
        </CardContent>
      </Card>
    </>
  );
}
