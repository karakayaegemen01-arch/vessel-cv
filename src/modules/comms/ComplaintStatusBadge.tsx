"use client";

import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { ComplaintStatus } from "@/domain/types";

export function ComplaintStatusBadge({ status }: { status: ComplaintStatus }) {
  const { t } = useI18n();
  return <Badge tone={status === "new" ? "red" : status === "reviewing" ? "yellow" : "green"}>{t(`complaint.status.${status}`)}</Badge>;
}
