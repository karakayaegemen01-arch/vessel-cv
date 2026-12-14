import { daysUntil } from "@/lib/utils";

/** Sertifika/kontrat uyarı seviyesi: 90 / 60 / 30 gün kuralı */
export type ExpiryLevel = "expired" | "critical" | "warning" | "notice" | "ok" | "none";

export function getExpiryLevel(expiresAt: string | null | undefined): ExpiryLevel {
  if (!expiresAt) return "none";
  const days = daysUntil(expiresAt);
  if (days < 0) return "expired";
  if (days <= 30) return "critical";
  if (days <= 60) return "warning";
  if (days <= 90) return "notice";
  return "ok";
}

export const RADAR_LEVELS: ExpiryLevel[] = ["expired", "critical", "warning", "notice"];

export function isOnRadar(expiresAt: string | null | undefined) {
  return RADAR_LEVELS.includes(getExpiryLevel(expiresAt));
}
