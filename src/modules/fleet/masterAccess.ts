import type { Assignment, User } from "@/domain/types";

/**
 * Gemi hesabının bağlı olduğu gemi. Gemi hesabı kişiye değil gemiye aittir; kaptan değişse de erişim sürer.
 * (assignments parametresi eski çağrılarla uyum için duruyor.)
 */
export function accountVesselId(user: User | null, _assignments?: Assignment[]): string | null {
  return user?.role === "vessel" ? (user.vesselId ?? null) : null;
}
