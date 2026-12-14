"use client";

import { useParams } from "next/navigation";
import { OfficeSection } from "@/components/layout/OfficeSection";

// Henüz geliştirilmemiş ofis modülleri (Faz 2-5) için ortak yer tutucu sayfa
export default function OfficeModulePage() {
  const { section } = useParams<{ section: string }>();
  return <OfficeSection sectionKey={section} />;
}
