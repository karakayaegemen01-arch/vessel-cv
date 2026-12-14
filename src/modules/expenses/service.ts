// Yol masrafı iş kuralları: kaptan/mürettebat girer, ofis tam veya kısmi onaylar,
// onaylanan tutar maaş hesabına "yol masrafı" kalemi olarak eklenir.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { ExpenseCategory, TravelExpense, User } from "@/domain/types";

const CAT_TR: Record<ExpenseCategory, string> = { hotel: "Otel", transfer: "Transfer", visa: "Vize", meal: "Yemek", baggage: "Fazla bagaj", other: "Diğer" };
const CAT_EN: Record<ExpenseCategory, string> = { hotel: "Hotel", transfer: "Transfer", visa: "Visa", meal: "Meal", baggage: "Excess baggage", other: "Other" };

function money(n: number, c: string) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: c, maximumFractionDigits: 2 }).format(n);
}

export async function submitExpense(input: Omit<TravelExpense, "id" | "createdAt" | "status">, by: User) {
  const repos = getRepositories();
  await repos.travel.createExpense({ ...input, status: "pending", submittedByUserId: by.id, submittedByName: by.fullName, submittedByCrewId: by.crewMemberId });
  const [users, crew] = await Promise.all([repos.users.list(), repos.crew.getById(input.crewId)]);
  const name = crew ? `${crew.firstName} ${crew.lastName}` : "";
  for (const u of users.filter((x) => x.role === "admin" || x.role === "crewing")) {
    await repos.notifications.create({
      userId: u.id,
      type: "request",
      title: { tr: `Yeni masraf: ${name}`, en: `New expense: ${name}` },
      body: {
        tr: `${CAT_TR[input.category]} · ${money(input.amount, input.currency)}${input.receipt ? "" : " · fişsiz (elle girildi)"}`,
        en: `${CAT_EN[input.category]} · ${money(input.amount, input.currency)}${input.receipt ? "" : " · no receipt (manual)"}`,
      },
      link: "/office/travel",
    });
  }
  notifyDataChanged();
}

async function addToPayroll(e: TravelExpense, amount: number, currency: TravelExpense["currency"], partial: boolean) {
  const repos = getRepositories();
  const item = await repos.payroll.createItem({
    crewId: e.crewId,
    type: "travel_expense",
    period: new Date().toISOString().slice(0, 7),
    amount,
    currency,
    description: `Yol masrafı: ${CAT_TR[e.category]}${partial ? " (kısmi)" : ""}`,
    sourceExpenseId: e.id,
  });
  return item.id;
}

async function notifySubmitter(e: TravelExpense, title: { tr: string; en: string }, body: { tr: string; en: string }) {
  const repos = getRepositories();
  const users = await repos.users.list();
  const ids = new Set<string>();
  if (e.submittedByUserId) ids.add(e.submittedByUserId);
  const crewUser = users.find((u) => u.crewMemberId === e.crewId);
  if (crewUser) ids.add(crewUser.id);
  for (const userId of ids) {
    const u = users.find((x) => x.id === userId);
    await repos.notifications.create({ userId, type: "request", title, body, link: u?.role === "crew" ? "/portal/expenses" : "/office/expenses" });
  }
}

export async function approveFull(e: TravelExpense, reviewer: string) {
  const payrollItemId = await addToPayroll(e, e.amount, e.currency, false);
  await getRepositories().travel.updateExpense(e.id, {
    status: "approved",
    approvedAmount: e.amount,
    approvedCurrency: e.currency,
    reviewedAt: new Date().toISOString(),
    reviewedBy: reviewer,
    payrollItemId,
  });
  await notifySubmitter(
    e,
    { tr: "Masrafınız onaylandı", en: "Your expense was approved" },
    {
      tr: `${CAT_TR[e.category]} · ${money(e.amount, e.currency)} maaşınıza yol masrafı olarak eklendi.`,
      en: `${CAT_EN[e.category]} · ${money(e.amount, e.currency)} added to your wage as travel expense.`,
    },
  );
  notifyDataChanged();
}

export async function approvePartial(e: TravelExpense, amount: number, currency: TravelExpense["currency"], reason: string, reviewer: string) {
  const payrollItemId = await addToPayroll(e, amount, currency, true);
  await getRepositories().travel.updateExpense(e.id, {
    status: "partial",
    approvedAmount: amount,
    approvedCurrency: currency,
    reviewNote: reason,
    reviewedAt: new Date().toISOString(),
    reviewedBy: reviewer,
    payrollItemId,
  });
  await notifySubmitter(
    e,
    { tr: "Masrafınız kısmen onaylandı", en: "Your expense was partly approved" },
    { tr: `${money(amount, currency)} onaylandı. Sebep: ${reason}`, en: `${money(amount, currency)} approved. Reason: ${reason}` },
  );
  notifyDataChanged();
}

export async function rejectExpense(e: TravelExpense, reason: string, reviewer: string) {
  await getRepositories().travel.updateExpense(e.id, { status: "rejected", reviewNote: reason, reviewedAt: new Date().toISOString(), reviewedBy: reviewer });
  await notifySubmitter(e, { tr: "Masrafınız reddedildi", en: "Your expense was rejected" }, { tr: `Sebep: ${reason}`, en: `Reason: ${reason}` });
  notifyDataChanged();
}

export async function deleteOwnExpense(id: string) {
  await getRepositories().travel.removeExpense(id);
  notifyDataChanged();
}
