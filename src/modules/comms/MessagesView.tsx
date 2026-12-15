"use client";

import { PageHeader } from "@/components/shared/PageHeader";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { ChatThread } from "./ChatThread";

/** Personel ya da gemi hesabı: ofisle yazışma (gemi hesabında konuşma gemiye aittir) */
export function MessagesView() {
  const { t } = useI18n();
  const { user } = useSession();
  const owner = user?.role === "vessel" ? user.vesselId : user?.crewMemberId;
  if (!owner) return null;
  return (
    <>
      <PageHeader title={t("nav.messages")} subtitle={t("inbox.crewSubtitle")} />
      <ChatThread crewId={owner} viewerIsOffice={false} className="h-[calc(100vh-14rem)]" />
    </>
  );
}
