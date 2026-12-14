"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { MyExpensesView } from "@/modules/expenses/MyExpensesView";

export default function OfficeExpensesPage() {
  return (
    <OfficeSection sectionKey="expenses">
      <MyExpensesView />
    </OfficeSection>
  );
}
