"use client";

import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { RequestStatus } from "@/domain/types";

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const { t } = useI18n();
  return <Badge tone={status === "open" ? "yellow" : status === "approved" ? "green" : "red"}>{t(`req.status.${status}`)}</Badge>;
}
