// Bordro hesabı (saf fonksiyonlar). Kontrattaki ücret dökümü (Excel formülleri) gemideki gün sayısına göre
// orantılanır, ayın ek kalemleri (yol masrafı, ikramiye, avans, kesinti) eklenir, allotment ayrılır.
import type { Assignment, Contract, CrewMember, Payslip, PayslipLine, PayrollItem, Rank } from "@/domain/types";
import { PAYROLL_DEDUCTION_TYPES } from "@/domain/types";
import { contractBreakdown } from "@/modules/contracts/wage";

const r2 = (n: number) => Math.round(n * 100) / 100;

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** YYYY-MM → ayın ilk ve son günü */
export function periodBounds(period: string) {
  const [y, m] = period.split("-").map(Number);
  return { start: iso(new Date(y, m - 1, 1)), end: iso(new Date(y, m, 0)), daysInMonth: new Date(y, m, 0).getDate() };
}

export function currentPeriod(now: Date = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftPeriod(period: string, delta: number) {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function dayDiff(a: string, b: string) {
  return Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000);
}

/** Görevin bu aya düşen kısmı (gemideyken ayrılış için önce gerçekleşen, yoksa planlanan tarih, yoksa ay sonu) */
export function assignmentSpan(a: Assignment, period: string): { from: string; to: string; days: number } | null {
  if (!a.signOnDate || a.status === "planned" || a.status === "cancelled") return null;
  const { start, end, daysInMonth } = periodBounds(period);
  const stop = a.actualSignOffDate ?? (a.status === "onboard" ? (a.plannedSignOffDate && a.plannedSignOffDate < end ? a.plannedSignOffDate : end) : null);
  if (!stop) return null;
  const from = a.signOnDate > start ? a.signOnDate : start;
  const to = stop < end ? stop : end;
  if (from > to) return null;
  const actual = dayDiff(from, to) + 1;
  // Tam ay = 30 gün (denizcilik bordrosunda ay 30 gün sayılır)
  const days = actual >= daysInMonth ? 30 : Math.min(30, actual);
  return { from, to, days };
}

export interface PayrollInput {
  period: string;
  crew: CrewMember;
  assignment: Assignment;
  contract?: Contract;
  rank?: Rank;
  items: PayrollItem[];
}

export type PayslipDraft = Omit<Payslip, "id" | "publishedAt" | "publishedBy">;

/** Bir personelin o ayki bordrosunu hesaplar (yayınlanmamış taslak) */
export function computePayslip({ period, crew, assignment, contract, rank, items }: PayrollInput): PayslipDraft | null {
  const span = assignmentSpan(assignment, period);
  if (!span) return null;
  const monthlyWage = contract?.basicWage ?? rank?.baseWage ?? 0;
  const currency = contract?.currency ?? "USD";
  const factor = span.days / 30;
  const b = contractBreakdown({ basicWage: monthlyWage, baseWage: contract?.baseWage });

  const lines: PayslipLine[] = [
    { kind: "earning", code: "base", amount: r2(b.base * factor), currency },
    { kind: "earning", code: "overtime", amount: r2(b.overtime * factor), currency },
    { kind: "earning", code: "leavePay", amount: r2(b.leavePay * factor), currency },
    { kind: "earning", code: "leaveSubsistence", amount: r2(b.leaveSubsistence * factor), currency },
    { kind: "earning", code: "bonus", amount: r2(b.bonus * factor), currency },
  ];
  // Yuvarlama farkı toplamı bozmasın: kalemler toplamı = ücret × gün / 30
  const target = r2(monthlyWage * factor);
  const sum = r2(lines.reduce((s, l) => s + l.amount, 0));
  if (sum !== target) lines[4].amount = r2(lines[4].amount + (target - sum));

  for (const it of items) {
    lines.push({
      kind: PAYROLL_DEDUCTION_TYPES.includes(it.type) ? "deduction" : "addition",
      code: it.type,
      label: it.description,
      amount: r2(it.amount),
      currency: it.currency,
      payrollItemId: it.id,
    });
  }

  const same = lines.filter((l) => l.currency === currency);
  const gross = r2(same.filter((l) => l.kind !== "deduction").reduce((s, l) => s + l.amount, 0));
  const deductions = r2(same.filter((l) => l.kind === "deduction").reduce((s, l) => s + l.amount, 0));
  const net = r2(gross - deductions);

  const other = new Map<PayslipLine["currency"], number>();
  for (const l of lines.filter((x) => x.currency !== currency))
    other.set(l.currency, r2((other.get(l.currency) ?? 0) + (l.kind === "deduction" ? -l.amount : l.amount)));

  const al = crew.allotment;
  const allotmentAmount = al ? Math.min(Math.max(0, net), r2((target * al.percent) / 100)) : 0;

  return {
    crewId: crew.id,
    period,
    vesselId: assignment.vesselId,
    rankId: assignment.rankId,
    contractId: contract?.id,
    currency,
    monthlyWage,
    days: span.days,
    signOn: span.from,
    signOff: span.to,
    lines,
    gross,
    deductions,
    net,
    otherCurrency: [...other.entries()].map(([c, amount]) => ({ currency: c, amount })),
    allotment:
      al && allotmentAmount > 0
        ? { recipientName: al.recipientName, bankName: al.bankName, iban: al.iban, percent: al.percent, amount: allotmentAmount, status: "scheduled" }
        : undefined,
    toCrew: { amount: r2(net - allotmentAmount), bankName: crew.bank?.bankName, iban: crew.bank?.iban, status: "scheduled" },
  };
}

export interface LineSums {
  advance: number;
  slopchest: number;
  /** Yol masrafları para birimine göre */
  travel: { currency: PayslipLine["currency"]; amount: number }[];
  otherAdd: number;
  otherDed: number;
}

/** Bordro satırlarının özetleri (ana para biriminde; yol masrafı her para biriminde ayrı) */
export function lineSums(slip: Pick<Payslip, "lines" | "currency">): LineSums {
  const main = slip.lines.filter((l) => l.currency === slip.currency);
  const sum = (f: (l: PayslipLine) => boolean) => r2(main.filter(f).reduce((s, l) => s + l.amount, 0));
  const travel = new Map<PayslipLine["currency"], number>();
  slip.lines.filter((l) => l.code === "travel_expense").forEach((l) => travel.set(l.currency, r2((travel.get(l.currency) ?? 0) + l.amount)));
  return {
    advance: sum((l) => l.code === "advance"),
    slopchest: sum((l) => l.code === "slopchest"),
    travel: [...travel.entries()].map(([currency, amount]) => ({ currency, amount })),
    otherAdd: sum((l) => l.kind === "addition" && l.code !== "travel_expense"),
    otherDed: sum((l) => l.kind === "deduction" && l.code !== "advance" && l.code !== "slopchest"),
  };
}

/** Ayın tüm bordro taslakları: o ay gemide günü olan her görev için bir satır (aynı kişinin aynı aydaki ek kalemleri ilk satıra) */
export function computePeriod(
  period: string,
  data: { crew: CrewMember[]; assignments: Assignment[]; contracts: Contract[]; ranks: Rank[]; items: PayrollItem[] },
): PayslipDraft[] {
  const crewById = new Map(data.crew.map((c) => [c.id, c]));
  const used = new Set<string>();
  const out: PayslipDraft[] = [];
  const sorted = [...data.assignments].sort((a, b) => (b.signOnDate ?? "").localeCompare(a.signOnDate ?? ""));
  for (const a of sorted) {
    const crew = crewById.get(a.crewId);
    if (!crew || !assignmentSpan(a, period)) continue;
    const first = !used.has(a.crewId);
    used.add(a.crewId);
    const draft = computePayslip({
      period,
      crew,
      assignment: a,
      contract: data.contracts.find((k) => k.id === a.contractId),
      rank: data.ranks.find((r) => r.id === a.rankId),
      items: first ? data.items.filter((i) => i.crewId === a.crewId && i.period === period) : [],
    });
    if (draft) out.push(draft);
  }
  return out;
}
