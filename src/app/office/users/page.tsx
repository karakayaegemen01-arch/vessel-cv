"use client";

import { OfficeSection } from "@/components/layout/OfficeSection";
import { UsersView } from "@/modules/users/UsersView";

export default function UsersPage() {
  return (
    <OfficeSection sectionKey="users">
      <UsersView />
    </OfficeSection>
  );
}
