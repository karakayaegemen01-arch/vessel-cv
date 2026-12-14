"use client";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { DocumentStatus } from "@/domain/types";

const tones: Record<DocumentStatus, BadgeTone> = { pending_review: "yellow", approved: "green", rejected: "red", expired: "red" };

export function DocStatusBadge({ status }: { status: DocumentStatus }) {
  const { t } = useI18n();
  return <Badge tone={tones[status]}>{t(`myDocs.status.${status}`)}</Badge>;
}
