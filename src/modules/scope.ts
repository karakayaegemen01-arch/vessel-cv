import type { User } from "@/domain/types";

/** Master rolü yalnızca kendi gemisini görür; diğer ofis rolleri tüm filoyu görür. */
export function vesselScope(user: User | null): string | undefined {
  return user?.role === "master" ? user.vesselId : undefined;
}
