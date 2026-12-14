"use client";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { useI18n } from "@/core/i18n/I18nProvider";
import { getExpiryLevel, type ExpiryLevel } from "@/domain/rules/expiry";
import { daysUntil } from "@/lib/utils";

const toneByLevel: Record<ExpiryLevel, BadgeTone> = {
  expired: "red",
  critical: "orange",
  warning: "yellow",
  notice: "blue",
  ok: "green",
  none: "neutral",
};

/** 90 / 60 / 30 gün renk kodlu bitiş etiketi */
export function ExpiryChip({ expiresAt }: { expiresAt: string | null }) {
  const { t } = useI18n();
  const level = getExpiryLevel(expiresAt);
  if (!expiresAt) return <Badge tone="neutral">{t("common.noExpiry")}</Badge>;
  const days = daysUntil(expiresAt);
  const label =
    days < 0 ? t("common.expiredAgo", { n: Math.abs(days) }) : days === 0 ? t("common.today") : t("common.daysLeft", { n: days });
  return <Badge tone={toneByLevel[level]}>{label}</Badge>;
}
