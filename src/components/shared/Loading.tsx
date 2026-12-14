"use client";

import { Loader2 } from "lucide-react";
import { useI18n } from "@/core/i18n/I18nProvider";

export function Loading() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      {t("common.loading")}
    </div>
  );
}
