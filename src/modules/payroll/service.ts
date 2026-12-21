// Bordro iş kuralları: ofis ayın bordrosunu hesaplar, yayınlar (personel Cüzdan'da görür), ödemeleri işaretler.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { PayslipDraft } from "@/domain/rules/payroll";
import type { AttachedFile, Payslip, PayrollItem, PaymentStatus } from "@/domain/types";

export function periodLabel(period: string, locale: "tr" | "en") {
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(locale === "tr" ? "tr-TR" : "en-GB", { month: "long", year: "numeric" });
}

const PERIOD_TR = (p: string) => periodLabel(p, "tr");
const PERIOD_EN = (p: string) => periodLabel(p, "en");

async function crewUserId(crewId: string) {
  const users = await getRepositories().users.list();
  return users.find((u) => u.crewMemberId === crewId && u.active !== false)?.id;
}

export async function publishPayslips(drafts: PayslipDraft[], by: string) {
  const repos = getRepositories();
  const now = new Date().toISOString();
  for (const d of drafts) {
    await repos.payroll.createPayslip({ ...d, publishedAt: now, publishedBy: by });
    const userId = await crewUserId(d.crewId);
    if (userId)
      await repos.notifications.create({
        userId,
        type: "payroll",
        title: { tr: "Bordronuz yayınlandı", en: "Your payslip was published" },
        body: { tr: `${PERIOD_TR(d.period)} bordronuz Cüzdan ekranında.`, en: `Your ${PERIOD_EN(d.period)} payslip is in your Wallet.` },
        link: "/portal/wallet",
      });
  }
  notifyDataChanged();
}

/** Yayından kaldırır (ödeme yapılmadıysa): bordro yeniden taslak olarak hesaplanır */
export async function unpublishPayslip(slip: Payslip) {
  await getRepositories().payroll.removePayslip(slip.id);
  notifyDataChanged();
}

export function isLocked(slip: Payslip) {
  return slip.toCrew.status === "paid" || slip.allotment?.status === "paid";
}

export async function setPayment(
  slip: Payslip,
  target: "crew" | "allotment",
  status: PaymentStatus,
  info: { reference?: string; note?: string; date?: string },
) {
  const repos = getRepositories();
  const stamp = status === "paid" ? { paidAt: info.date ? `${info.date}T12:00:00` : new Date().toISOString() } : { paidAt: undefined };
  if (target === "crew")
    await repos.payroll.updatePayslip(slip.id, { toCrew: { ...slip.toCrew, status, reference: info.reference, note: info.note, ...stamp } });
  else if (slip.allotment)
    await repos.payroll.updatePayslip(slip.id, { allotment: { ...slip.allotment, status, reference: info.reference, note: info.note, ...stamp } });

  if (status === "paid" || status === "failed") {
    const userId = await crewUserId(slip.crewId);
    if (userId) {
      const who = target === "crew" ? { tr: "hesabınıza", en: "to your account" } : { tr: "allotment alıcınıza", en: "to your allotment recipient" };
      await repos.notifications.create({
        userId,
        type: "payroll",
        title: status === "paid" ? { tr: "Ödeme gönderildi", en: "Payment sent" } : { tr: "Ödeme gerçekleşmedi", en: "Payment failed" },
        body:
          status === "paid"
            ? { tr: `${PERIOD_TR(slip.period)} ödemesi ${who.tr} gönderildi.`, en: `${PERIOD_EN(slip.period)} payment was sent ${who.en}.` }
            : {
                tr: `${PERIOD_TR(slip.period)} ödemesi ${who.tr} gönderilemedi.${info.note ? " " + info.note : ""} Lütfen banka bilgilerinizi kontrol edin.`,
                en: `${PERIOD_EN(slip.period)} payment ${who.en} failed.${info.note ? " " + info.note : ""} Please check your bank details.`,
              },
        link: "/portal/wallet",
      });
    }
  }
  notifyDataChanged();
}

export async function attachPayslipFile(slip: Payslip, file: AttachedFile | undefined) {
  await getRepositories().payroll.updatePayslip(slip.id, { file });
  notifyDataChanged();
}

export async function addPayrollItem(item: Omit<PayrollItem, "id" | "createdAt">) {
  await getRepositories().payroll.createItem(item);
  notifyDataChanged();
}

export async function removePayrollItem(id: string) {
  await getRepositories().payroll.removeItem(id);
  notifyDataChanged();
}
