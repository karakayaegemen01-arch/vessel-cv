// Bordro iş kuralları: ofis ayın bordrosunu hesaplar, yayınlar (personel Cüzdan'da görür), ödemeleri işaretler.
import { notifyDataChanged } from "@/core/events";
import { getRepositories } from "@/data/provider";
import type { PayslipDraft } from "@/domain/rules/payroll";
import type { AttachedFile, Payslip, PayrollItem, PaymentStatus, User } from "@/domain/types";
import { shiftPeriod } from "@/domain/rules/payroll";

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
  // Gemi hesaplarına toplu liste bildirimi (gemi başına bir kez)
  const users = await repos.users.list();
  const vesselIds = [...new Set(drafts.map((d) => d.vesselId))];
  for (const vid of vesselIds) {
    const vu = users.find((u) => u.role === "vessel" && u.vesselId === vid && u.active !== false);
    const period = drafts.find((d) => d.vesselId === vid)!.period;
    if (vu)
      await repos.notifications.create({
        userId: vu.id,
        type: "payroll",
        title: { tr: `${PERIOD_TR(period)} maaş listesi yayınlandı`, en: `${PERIOD_EN(period)} payroll list published` },
        body: {
          tr: "Personelin alacakları, kesinti ve eklentileri Maaş listesinde. Her personel kendi bordrosunu teyit edecek.",
          en: "Each seafarer's pay, deductions and additions are in the payroll list. Every seafarer confirms their own payslip.",
        },
        link: "/office/onboardCash",
      });
  }
  for (const d of drafts) {
    await repos.payroll.createPayslip({ ...d, publishedAt: now, publishedBy: by });
    const userId = await crewUserId(d.crewId);
    if (userId)
      await repos.notifications.create({
        userId,
        type: "payroll",
        title: { tr: "Bordronuz yayınlandı", en: "Your payslip was published" },
        body: {
          tr: `${PERIOD_TR(d.period)} bordronuz Cüzdan ekranında. Kontrol edip "Maaşımda eksik olmadığını teyit ederim" deyin.`,
          en: `Your ${PERIOD_EN(d.period)} payslip is in your Wallet. Check it and confirm nothing is missing.`,
        },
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

/** "Maaşımda eksik olmadığını teyit ederim" (personel kendisi ya da ofis personel adına) */
export async function confirmPayslip(slip: Payslip, by: User) {
  const repos = getRepositories();
  const office = by.role !== "crew";
  await repos.payroll.updatePayslip(slip.id, { crewConfirm: { at: new Date().toISOString(), by: office ? "office" : "crew", byName: by.fullName } });
  if (office) {
    const userId = await crewUserId(slip.crewId);
    if (userId)
      await repos.notifications.create({
        userId,
        type: "payroll",
        title: { tr: "Bordronuz adınıza teyit edildi", en: "Your payslip was confirmed on your behalf" },
        body: {
          tr: `${PERIOD_TR(slip.period)} bordronuz ofis tarafından teyit edildi.`,
          en: `Your ${PERIOD_EN(slip.period)} payslip was confirmed by the office.`,
        },
        link: "/portal/wallet",
      });
  }
  notifyDataChanged();
}

export async function undoConfirm(slip: Payslip) {
  await getRepositories().payroll.updatePayslip(slip.id, { crewConfirm: undefined });
  notifyDataChanged();
}

/**
 * Gemide verilen avans / slopchest: o ayın maaşından otomatik kesilir.
 * O ayın bordrosu yayınlandıysa bir sonraki aya aktarılır. Dönen değer: kesileceği ay.
 */
export async function addOnboardItem(
  input: { crewId: string; type: "advance" | "slopchest"; date: string; amount: number; currency: PayrollItem["currency"]; description: string },
  by: User,
) {
  const repos = getRepositories();
  let period = input.date.slice(0, 7);
  for (let i = 0; i < 12; i++) {
    const slips = await repos.payroll.listPayslips({ crewId: input.crewId, period });
    if (!slips.length) break;
    period = shiftPeriod(period, 1);
  }
  await repos.payroll.createItem({ ...input, period, createdBy: by.fullName, createdByUserId: by.id, vesselId: by.vesselId });
  const userId = await crewUserId(input.crewId);
  const amount = new Intl.NumberFormat("tr-TR", { style: "currency", currency: input.currency }).format(input.amount);
  const what = input.type === "advance" ? { tr: "Nakit avans", en: "Cash advance" } : { tr: "Slopchest", en: "Slopchest" };
  if (userId)
    await repos.notifications.create({
      userId,
      type: "payroll",
      title: { tr: `${what.tr}: ${amount}`, en: `${what.en}: ${amount}` },
      body: { tr: `${PERIOD_TR(period)} maaşınızdan kesilecek.`, en: `Will be deducted from your ${PERIOD_EN(period)} pay.` },
      link: "/portal/wallet",
    });
  notifyDataChanged();
  return period;
}
