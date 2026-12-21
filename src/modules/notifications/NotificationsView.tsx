"use client";

import Link from "next/link";
import {
  BookOpenCheck,
  CheckCheck,
  EyeOff,
  FileWarning,
  Megaphone,
  MessageSquare,
  Plane,
  Send,
  FileSignature,
  Star,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Loading } from "@/components/shared/Loading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { NotificationType } from "@/domain/types";
import { cn, formatDateTime } from "@/lib/utils";
import { useNotifications } from "./useNotifications";

const icons: Record<NotificationType, { icon: LucideIcon; tone: string }> = {
  document: { icon: FileWarning, tone: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
  flight: { icon: Plane, tone: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300" },
  request: { icon: Send, tone: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300" },
  announcement: { icon: Megaphone, tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" },
  contract: { icon: FileSignature, tone: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" },
  message: { icon: MessageSquare, tone: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300" },
  payroll: { icon: Wallet, tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" },
  appraisal: { icon: Star, tone: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
  qms: { icon: BookOpenCheck, tone: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300" },
  complaint: { icon: EyeOff, tone: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
};

export function NotificationsView() {
  const { t, locale } = useI18n();
  const { items, unreadCount, markRead, markAllRead } = useNotifications();
  if (!items) return <Loading />;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{t("portal.notificationsTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("portal.unread", { n: unreadCount })}</p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            {t("portal.markAllRead")}
          </Button>
        )}
      </div>

      <Card>
        {items.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">{t("portal.noNotifications")}</p>
        ) : (
          <ul className="divide-y">
            {items.map((n) => {
              const { icon: Icon, tone } = icons[n.type];
              const unread = !n.readAt;
              const content = (
                <div className={cn("flex gap-3 px-4 py-3.5", unread && "bg-accent/40")}>
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-sm", tone)}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm", unread ? "font-semibold" : "font-medium")}>{n.title[locale]}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{n.body[locale]}</p>
                    <p className="mt-1 text-xs text-muted-foreground/80">{formatDateTime(n.createdAt, locale)}</p>
                  </div>
                  {unread && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />}
                </div>
              );
              return (
                <li key={n.id}>
                  {n.link ? (
                    <Link href={n.link} onClick={() => markRead(n.id)} className="block hover:bg-muted/50">
                      {content}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => markRead(n.id)} className="block w-full text-left hover:bg-muted/50">
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
