"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";

// ISM evrakları son fazda şirketin evrak listesiyle düzenlenecek; o zamana kadar yer tutucu gösterilir.
// Hazır akış (gemiden gönder → ofis onayla/iade et) src/modules/ism altında duruyor.
export default function IsmPage() {
  return <OfficeSection sectionKey="ism" />;
}
