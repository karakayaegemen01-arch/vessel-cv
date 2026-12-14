"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { isOfficeRole } from "@/core/rbac/permissions";
import { useNotifications } from "./useNotifications";

export function NotificationBell() {
  const { t } = useI18n();
  const { unreadCount } = useNotifications();
  const { role } = useSession();
  const href = isOfficeRole(role) ? "/office/notifications" : "/portal/notifications";
  return (
    <Link
      href={href}
      aria-label={t("nav.notifications")}
      title={t("nav.notifications")}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border bg-card hover:bg-muted"
    >
      <Bell className="h-4 w-4" />
      {unreadCount > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
          {unreadCount}
        </span>
      )}
    </Link>
  );
}
