"use client";

import { notFound, useParams } from "next/navigation";
import { PORTAL_NAV } from "@/components/layout/nav-config";
import { ModulePlaceholder } from "@/components/shared/ModulePlaceholder";

// Henüz geliştirilmemiş portal modülleri için ortak yer tutucu sayfa
export default function PortalModulePage() {
  const { section } = useParams<{ section: string }>();
  const item = PORTAL_NAV.find((i) => i.key === section);
  if (!item) notFound();
  return <ModulePlaceholder titleKey={`nav.${item.key}`} descriptionKey={`modules.${item.key}`} phase={item.phase} />;
}
