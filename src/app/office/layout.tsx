import type { ReactNode } from "react";
import { OfficeShell } from "@/components/layout/OfficeShell";

export default function OfficeLayout({ children }: { children: ReactNode }) {
  return <OfficeShell>{children}</OfficeShell>;
}
