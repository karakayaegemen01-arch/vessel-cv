"use client";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewStatus } from "@/domain/types";

const tones: Record<CrewStatus | "planned", BadgeTone> = {
  onboard: "blue",
  on_leave: "neutral",
  available: "green",
  inactive: "neutral",
  planned: "yellow",
};

export function StatusBadge({ status }: { status: CrewStatus | "planned" }) {
  const { t } = useI18n();
  return <Badge tone={tones[status]}>{t(`status.${status}`)}</Badge>;
}
