"use client";

import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ModulePlaceholder } from "@/components/shared/ModulePlaceholder";
import { NoAccess } from "@/components/shared/NoAccess";
import { useSession } from "@/core/auth/session";
import { can } from "@/core/rbac/permissions";
import { OFFICE_NAV } from "./nav-config";

/** Ofis sayfalarını yetki kontrolünden geçirir; henüz yapılmamış modüller için yer tutucu gösterir. */
export function OfficeSection({ sectionKey, children }: { sectionKey: string; children?: ReactNode }) {
  const { role } = useSession();
  const item = OFFICE_NAV.find((i) => i.key === sectionKey);
  if (!item) notFound();
  if (!can(role, item.permission)) return <NoAccess />;
  if (!children) return <ModulePlaceholder titleKey={`nav.${item.key}`} descriptionKey={`modules.${item.key}`} phase={item.phase} />;
  return <>{children}</>;
}
