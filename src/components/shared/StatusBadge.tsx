"use client";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewDisplayStatus } from "@/domain/rules/crew";

const tones: Record<CrewDisplayStatus, BadgeTone> = {
  onboard: "blue",
  on_leave: "neutral",
  available: "green",
  inactive: "neutral",
  planned: "yellow",
};

export function StatusBadge({ status }: { status: CrewDisplayStatus }) {
  const { t } = useI18n();
  return <Badge tone={tones[status]}>{t(`status.${status}`)}</Badge>;
}
