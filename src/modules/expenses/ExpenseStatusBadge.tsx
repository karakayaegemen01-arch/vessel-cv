"use client";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { ExpenseStatus } from "@/domain/types";

const TONE: Record<ExpenseStatus, BadgeTone> = { pending: "yellow", approved: "green", partial: "blue", rejected: "red" };

export function ExpenseStatusBadge({ status }: { status: ExpenseStatus }) {
  const { t } = useI18n();
  return <Badge tone={TONE[status]}>{t(`expenses.status.${status}`)}</Badge>;
}
