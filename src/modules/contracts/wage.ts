// Ücret dökümü — şirketin kontrat Excel'indeki formüllerin aynısı:
//   Garanti fazla mesai  = Taban × 12 × 1,25 / 52 / 48 × 104 saat
//   İzin ücreti (ay)     = Taban / 30 × 1,443
//   İzin istihkakı (ay)  = Taban / 30 × 2,5
//   Fazla mesai raici    = Taban / 208 × 1,25 (saatlik)
//   Konsolide ücret      = Taban + fazla mesai + izin ücreti + izin istihkakı
//   Toplam (her şey dahil) = Konsolide + şirket ikramiyesi
import type { Contract } from "@/domain/types";

export const GT_OVERTIME_HOURS = 104;

/** Konsolide ücretin taban ücrete oranı (Excel formüllerinden) */
const CONSOLIDATED_FACTOR = 1 + (12 * 1.25 * GT_OVERTIME_HOURS) / 52 / 48 + 1.443 / 30 + 2.5 / 30;

export interface WageBreakdown {
  base: number;
  overtime: number;
  overtimeRate: number;
  leavePay: number;
  leaveSubsistence: number;
  consolidated: number;
  bonus: number;
  total: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Toplam ücrete göre önerilen taban ücret (Excel örneğindeki oran: 673 taban → 1.800 toplam) */
export function suggestBaseWage(total: number) {
  return Math.round(total * (673 / 1800));
}

export function wageBreakdown(base: number, total: number): WageBreakdown {
  const overtime = (base * 12 * 1.25 * GT_OVERTIME_HOURS) / 52 / 48;
  const leavePay = (base / 30) * 1.443;
  const leaveSubsistence = (base / 30) * 2.5;
  const consolidated = base + overtime + leavePay + leaveSubsistence;
  return {
    base: r2(base),
    overtime: r2(overtime),
    overtimeRate: r2((base / 208) * 1.25),
    leavePay: r2(leavePay),
    leaveSubsistence: r2(leaveSubsistence),
    consolidated: r2(consolidated),
    bonus: r2(total - consolidated),
    total: r2(total),
  };
}

/** En yüksek taban ücret (ikramiye eksiye düşmesin) */
export function maxBaseWage(total: number) {
  return Math.floor(total / CONSOLIDATED_FACTOR);
}

export function contractBreakdown(k: Pick<Contract, "basicWage" | "baseWage">) {
  return wageBreakdown(k.baseWage ?? suggestBaseWage(k.basicWage), k.basicWage);
}
