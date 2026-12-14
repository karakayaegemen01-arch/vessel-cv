"use client";

import type { ReactNode } from "react";
import { useSession } from "@/core/auth/session";
import { can, type Permission } from "./permissions";

export function Can({
  permission,
  children,
  fallback = null,
}: {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { role } = useSession();
  return <>{can(role, permission) ? children : fallback}</>;
}
