"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/core/auth/session";
import { DATA_CHANGED_EVENT as CHANGE_EVENT } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { AppNotification } from "@/domain/types";


/** Oturumdaki kullanıcının bildirimleri. Okundu işaretlenince tüm ekranlar (ör. üst bardaki zil) güncellenir. */
export function useNotifications() {
  const { user } = useSession();
  const [items, setItems] = useState<AppNotification[] | null>(null);

  const load = useCallback(() => {
    if (!user) return;
    getRepositories().notifications.listForUser(user.id).then(setItems);
  }, [user]);

  useEffect(() => {
    load();
    window.addEventListener(CHANGE_EVENT, load);
    return () => window.removeEventListener(CHANGE_EVENT, load);
  }, [load]);

  const markRead = useCallback(async (id: string) => {
    await getRepositories().notifications.markRead(id);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const markAllRead = useCallback(async () => {
    if (!user) return;
    await getRepositories().notifications.markAllRead(user.id);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [user]);

  return {
    items,
    unreadCount: items?.filter((n) => !n.readAt).length ?? 0,
    markRead,
    markAllRead,
  };
}
