"use client";

import { PageHeader } from "@/components/shared/PageHeader";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { ChatThread } from "./ChatThread";

/** Personel (ve kaptan): ofisle yazışma */
export function MessagesView() {
  const { t } = useI18n();
  const { user } = useSession();
  if (!user?.crewMemberId) return null;
  return (
    <>
      <PageHeader title={t("nav.messages")} subtitle={t("inbox.crewSubtitle")} />
      <ChatThread crewId={user.crewMemberId} viewerIsOffice={false} className="h-[calc(100vh-14rem)]" />
    </>
  );
}
